import { createFileRoute, Link } from "@tanstack/react-router";

import { ClassHost } from "@/components/live/ClassHost";
import { ClassStudent } from "@/components/live/ClassStudent";
import { audienceText, ListState, RoleNote } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { isHost, useLiveLists } from "@/lib/live/api";
import { lasts, watClock, watDay } from "@/lib/live/time";
import { site } from "@/lib/site";

const title = `Live class | ${site.name}`;
const description = "One live class: when it is, who teaches it and how to join.";

export const Route = createFileRoute("/live-classes/$id")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClassPage,
});

function ClassPage() {
  const { id } = Route.useParams();
  const lists = useLiveLists();
  const item = lists.classes.find((one) => one.id === id);
  return (
    <StudyPage title={item?.title ?? "Live class"} intro={item?.description}>
      {lists.status !== "ready" ? (
        <ListState lists={lists} what="Live classes" />
      ) : lists.role !== "student" && !isHost(lists.role) ? (
        <RoleNote role={lists.role} what="live classes" />
      ) : !item ? (
        <div>
          <p className="text-lg">We could not find this class, or you are not invited to it.</p>
          <Link to="/live-classes" className={buttonClass("cta", "mt-6")}>
            See your classes
          </Link>
        </div>
      ) : (
        <div className="grid gap-12">
          {item.cancelled ? (
            <p className="max-w-2xl rounded-2xl border-2 border-destructive px-5 py-4 text-lg font-semibold">
              This class has been cancelled.
            </p>
          ) : null}
          <dl className="max-w-3xl divide-y border-y text-lg">
            {[
              ["Subject", `${item.subject}: ${item.topic}`],
              ["When", `${watDay(item.starts_at)}, ${watClock(item.starts_at)} (Nigerian time)`],
              ["Length", lasts(item.minutes)],
              [
                "Teacher",
                item.teacher_name === item.host_name
                  ? `Hosted by ${item.host_name}`
                  : `${item.teacher_name}. Hosted by ${item.host_name}`,
              ],
              ["For", audienceText(item, item.mine)],
              [
                "Recording",
                item.recorded ? "This class will be recorded" : "This class will not be recorded",
              ],
            ].map(([label, value]) => (
              <div key={label} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="font-semibold">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {item.mine ? (
            <ClassHost item={item} who={lists.who} />
          ) : (
            <ClassStudent item={item} quizzes={lists.quizzes} />
          )}
        </div>
      )}
    </StudyPage>
  );
}
