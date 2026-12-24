import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import studentGirlImage from "@/assets/student-girl.webp";
import { site } from "@/lib/site";

import { buttonClass } from "./buttons";

/** The invitation to join, beside the form on the contact page. */
export function JoinBanner() {
  return (
    <section className="on-colour grid overflow-hidden rounded-3xl bg-deep text-deep-foreground sm:max-lg:grid-cols-2 sm:max-lg:items-end">
      <div className="p-6 sm:p-8 sm:max-lg:self-center">
        <h2 className="text-3xl font-bold sm:text-4xl">The door is open. Step through.</h2>
        <p className="mt-4 text-lg text-deep-foreground/85">
          Take the readiness test, get your plan and start preparing with a mentor beside you.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/join" className={buttonClass("cta")}>
            {site.joinLabel}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
          <Link to="/become-a-mentor" className={buttonClass("light")}>
            {site.mentorLabel}
          </Link>
        </div>
      </div>
      <div className="arch mx-auto w-full max-w-72 bg-cta p-[1.2%] pb-0 max-sm:max-w-56">
        <img
          src={studentGirlImage}
          alt="Illustration of a student writing in her notebook"
          width={720}
          height={960}
          loading="lazy"
          data-decorative=""
          decoding="async"
          className="arch aspect-[4/5] w-full object-cover object-top"
        />
      </div>
    </section>
  );
}
