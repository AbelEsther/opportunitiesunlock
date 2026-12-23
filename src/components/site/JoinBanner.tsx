import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import studentGirlImage from "@/assets/student-girl.webp";
import { site } from "@/lib/site";

import { buttonClass } from "./buttons";
import { Reveal } from "./Reveal";

/** The invitation to join, at the foot of the contact page. */
export function JoinBanner() {
  return (
    <section className="on-colour overflow-hidden bg-deep text-deep-foreground">
      <div className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-16 sm:px-6 md:grid-cols-[6fr_4fr] md:pt-24">
        <Reveal className="md:pb-24">
          <h2 className="text-4xl font-bold md:text-6xl">The door is open. Step through.</h2>
          <p className="mt-5 max-w-xl text-lg text-deep-foreground/85">
            Take the readiness test, get your plan and start preparing with a mentor beside you.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/join" className={buttonClass("cta", "min-h-14 px-7 text-lg")}>
              {site.joinLabel}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
            <Link to="/become-a-mentor" className={buttonClass("light", "min-h-14 px-7 text-lg")}>
              {site.mentorLabel}
            </Link>
          </div>
        </Reveal>
        <div className="arch mx-auto w-full max-w-64 bg-cta p-[1.2%] pb-0 md:max-w-none">
          <img
            src={studentGirlImage}
            alt="Illustration of a student writing in her notebook"
            width={720}
            height={960}
            loading="lazy"
            data-decorative=""
            decoding="async"
            className="arch aspect-[3/4] w-full object-cover"
          />
        </div>
      </div>
    </section>
  );
}
