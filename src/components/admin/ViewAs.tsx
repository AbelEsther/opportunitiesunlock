import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { useAdminAccess } from "@/lib/account/security";
import { useSessionUser } from "@/lib/account/session";
import { viewAs, type View } from "@/lib/account/view-as";

const choices: { as: View; name: string; about: string }[] = [
  {
    as: "student",
    name: "Student",
    about: "The dashboard, study plan, practice, Game room and AI study tutor.",
  },
  {
    as: "mentor",
    name: "Mentor",
    about: "The pages of an approved mentor who has no students yet.",
  },
  { as: "school", name: "School admin", about: "The pages of a school that is switched on." },
  {
    as: "organisation",
    name: "Organisation admin",
    about: "The same as a school, with an organisation’s wording.",
  },
  {
    as: "admin",
    name: "Admin",
    about: "What your other administrators see. Parts that only you have are left out.",
  },
];

/** Only for the Super Admin. */
export function ViewAs() {
  const access = useAdminAccess();
  const user = useSessionUser();
  if (access.isPending || !user) return <Loading />;
  return (
    <section aria-labelledby="view-as">
      <h2 id="view-as" className="text-3xl font-bold">
        View as
      </h2>
      {access.data?.super ? (
        <>
          <p className="mt-3 max-w-2xl text-lg">
            See the site the way each type of account sees it. You get a new account with nothing in
            it. You can look around and press things, but nothing is saved, and nobody’s information
            is opened.
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {choices.map(({ as, name, about }) => (
              <li key={as} className="flex flex-col items-start gap-4 rounded-2xl border p-5">
                <div className="flex-1">
                  <h3 className="text-xl font-bold">{name}</h3>
                  <p className="mt-1">{about}</p>
                </div>
                <button
                  type="button"
                  className={buttonClass("outline")}
                  onClick={() => viewAs(as, user.id)}
                >
                  View as {name.toLowerCase()}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-lg">Only the Super Admin can open this.</p>
      )}
    </section>
  );
}
