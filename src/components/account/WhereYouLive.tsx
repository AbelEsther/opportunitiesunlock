import { useState } from "react";

import { countries, nigerianStates, OTHER } from "@/lib/account/places";

import { Field, SelectField } from "./fields";

/** Country, then state. Both are chosen from a list, so they are always written the same way. */
export function WhereYouLive({
  country,
  state,
  onChange,
}: {
  country: string;
  state: string;
  onChange: (change: { country?: string; state?: string }) => void;
}) {
  const [otherCountry, setOtherCountry] = useState(country !== "" && !countries.includes(country));
  const [otherState, setOtherState] = useState(state !== "" && !nigerianStates.includes(state));
  const nigeria = country === "Nigeria" && !otherCountry;
  return (
    <div className="grid items-start gap-6 sm:grid-cols-2">
      <div className="grid gap-4">
        <SelectField
          label="Country"
          autoComplete="country-name"
          required
          value={otherCountry ? OTHER : country}
          onChange={(event) => {
            const other = event.target.value === OTHER;
            setOtherCountry(other);
            setOtherState(false);
            onChange({ country: other ? "" : event.target.value, state: "" });
          }}
        >
          <option value="">Choose</option>
          {countries.map((name) => (
            <option key={name}>{name}</option>
          ))}
          <option>{OTHER}</option>
        </SelectField>
        {otherCountry ? (
          <Field
            label="Type your country"
            required
            maxLength={120}
            value={country}
            onChange={(event) => onChange({ country: event.target.value })}
          />
        ) : null}
      </div>
      <div className="grid gap-4">
        {nigeria ? (
          <SelectField
            label="State"
            required
            value={otherState ? OTHER : state}
            onChange={(event) => {
              const other = event.target.value === OTHER;
              setOtherState(other);
              onChange({ state: other ? "" : event.target.value });
            }}
          >
            <option value="">Choose</option>
            {nigerianStates.map((name) => (
              <option key={name}>{name}</option>
            ))}
            <option>{OTHER}</option>
          </SelectField>
        ) : null}
        {!nigeria || otherState ? (
          <Field
            label={nigeria ? "Type your state or region" : "State or region"}
            required
            maxLength={120}
            value={state}
            onChange={(event) => onChange({ state: event.target.value })}
          />
        ) : null}
      </div>
    </div>
  );
}
