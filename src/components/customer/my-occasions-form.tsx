"use client";

import { useState, useTransition } from "react";
import { saveMyOccasions } from "@/app/(customer)/customer/rewards/actions";
import { MONTH_NAMES } from "@/lib/rewards";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

function Picker({ label, prefix, month, day }: { label: string; prefix: string; month: number | null; day: number | null }) {
  return (
    <fieldset className="customer-occasion">
      <legend>{label}</legend>
      <select name={`${prefix}Month`} aria-label={`${label} month`} defaultValue={month ?? ""}>
        <option value="">Month</option>
        {MONTH_NAMES.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
      </select>
      <select name={`${prefix}Day`} aria-label={`${label} day`} defaultValue={day ?? ""}>
        <option value="">Day</option>
        {DAYS.map((value) => <option key={value} value={value}>{value}</option>)}
      </select>
    </fieldset>
  );
}

export function MyOccasionsForm(props: { birthMonth: number | null; birthDay: number | null; anniversaryMonth: number | null; anniversaryDay: number | null }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <form
      className="customer-occasions-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => setMessage((await saveMyOccasions(data)).message));
      }}
    >
      <Picker label="Birthday" prefix="birth" month={props.birthMonth} day={props.birthDay} />
      <Picker label="Anniversary" prefix="anniversary" month={props.anniversaryMonth} day={props.anniversaryDay} />
      <button className="customer-primary-link" disabled={pending} type="submit">{pending ? "Saving…" : "Save"}</button>
      <p aria-live="polite">{message}</p>
    </form>
  );
}
