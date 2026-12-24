import { useState } from "react";

import { Ask } from "@/components/admin/Ask";
import { FormError } from "@/components/account/fields";
import { Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { tell, usePlay, useStaffTeams, type Team } from "@/lib/games/data";
import { TEAM_SIZE } from "@/lib/games/rules";
import { isMissing, useLive, useLiveLists } from "@/lib/live/api";
import type { People } from "@/lib/live/types";

import { Avatar } from "./play/Art";
import { Members, Share } from "./play/Quest";
import { TeamForm, teamArgs } from "./play/TeamForm";

/** Team Quest for mentors, school admins and administrators: the teams of their students, and a way to set one up. */
export function StaffTeams() {
  const lists = useLiveLists();
  const teams = useStaffTeams();
  const { account } = lists;
  const group = account.status === "school" && account.school?.status === "active";
  const people = useLive<People>(
    group ? "group_people" : "people",
    {},
    { who: lists.who, enabled: lists.status === "ready" },
  );
  const [making, setMaking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [told, setTold] = useState<number | null>(null);
  const { run, busy, error } = usePlay();
  if (teams.isError)
    return (
      <p className="text-lg">
        {isMissing(teams.error)
          ? "Team Quest will open soon."
          : /NOT_ALLOWED/.test(teams.error.message)
            ? "You can set up teams once your account is active."
            : "We could not load the teams. Check your connection."}
      </p>
    );
  if (!teams.data) return <Loading />;
  const students = people.data?.students ?? [];
  return (
    <div className="grid gap-10">
      {making ? (
        <section
          aria-labelledby="new-team"
          className="grid max-w-3xl gap-6 rounded-3xl border-2 p-6"
        >
          <h2 id="new-team" className="text-3xl font-extrabold">
            Set up a team
          </h2>
          <TeamForm
            busy={busy}
            error={error}
            onMake={(choice) =>
              void run(() =>
                tell<{ told: number }>("play_staff_make_team", {
                  ...teamArgs(choice),
                  p_students: chosen,
                }),
              ).then((made) => {
                if (!made) return;
                setTold(made.value.told);
                setChosen([]);
                setMaking(false);
                window.scrollTo(0, 0);
              })
            }
          >
            <fieldset>
              <legend className="font-semibold">Invite up to {TEAM_SIZE} students</legend>
              {students.length ? (
                <div className="mt-2 grid max-h-72 gap-1 overflow-y-auto rounded-xl border-2 border-input px-4 py-3">
                  {students.map((student) => (
                    <Tick
                      key={student.id}
                      label={student.name}
                      hint={student.subjects.join(", ")}
                      checked={chosen.includes(student.id)}
                      disabled={!chosen.includes(student.id) && chosen.length >= TEAM_SIZE}
                      onChange={(event) =>
                        setChosen(
                          event.target.checked
                            ? [...chosen, student.id]
                            : chosen.filter((id) => id !== student.id),
                        )
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="mt-2">You have no students to choose yet.</p>
              )}
              <p className="mt-2 text-muted-foreground">
                They see the invitation under their bell and join it themselves. A student who is in
                a team already is not invited.
              </p>
            </fieldset>
          </TeamForm>
          <button
            type="button"
            className={buttonClass("ghost", "justify-self-start")}
            onClick={() => setMaking(false)}
          >
            Cancel
          </button>
        </section>
      ) : (
        <div className="grid justify-items-start gap-4">
          <p className="max-w-2xl text-lg">
            Up to {TEAM_SIZE} students share one goal each week. They play under nicknames, there is
            no chat, and you see real names only for your own students.
          </p>
          {told === null ? null : (
            <p role="status" className="rounded-2xl bg-tint px-5 py-3 text-lg font-semibold">
              The team is ready.{" "}
              {told
                ? `${told} ${told === 1 ? "student has" : "students have"} an invitation.`
                : "Nobody was invited, so share its code with your students."}
            </p>
          )}
          <button
            type="button"
            className={buttonClass("cta")}
            onClick={() => {
              setTold(null);
              setMaking(true);
            }}
          >
            Set up a team
          </button>
        </div>
      )}
      <section aria-labelledby="teams">
        <h2 id="teams" className="text-3xl font-extrabold">
          Teams
        </h2>
        {teams.data.length ? (
          <ul className="mt-4 grid gap-6">
            {teams.data.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-lg">None of your students is in a team yet.</p>
        )}
      </section>
    </div>
  );
}

function TeamCard({ team }: { team: Team }) {
  const { run, busy, error } = usePlay();
  return (
    <li className="rounded-3xl border-2 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar player={team} className="size-16 text-4xl" />
        <div className="min-w-0 flex-1 basis-48">
          <h3 className="break-words text-2xl font-extrabold">{team.name}</h3>
          <p>
            {team.done ? "🎉 Goal reached: " : ""}
            {team.right} of {team.goal} right answers this week
          </p>
        </div>
      </div>
      <FormError>{error}</FormError>
      {team.members.length ? (
        <Members
          team={team}
          action={({ id, nickname }) =>
            id ? (
              <Ask
                label="Take out"
                title={`Take ${nickname} out of ${team.name}?`}
                busy={busy}
                onYes={() => void run(() => tell("play_staff_remove", { p_student: id }))}
              >
                They are told, and they can join another team. What they added stays with this team.
              </Ask>
            ) : null
          }
        />
      ) : (
        <p className="mt-4">Nobody has joined yet.</p>
      )}
      {team.members.length < TEAM_SIZE ? <Share team={team} /> : null}
    </li>
  );
}
