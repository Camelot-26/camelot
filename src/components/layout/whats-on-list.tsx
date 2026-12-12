"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { requestSeats } from "@/app/(public)/whats-on/actions";
import type { SaleState } from "@/lib/shows";

export type PublicShow = {
  id: string; title: string; category: string; description: string; date: string; time: string;
  priceNote: string | null; image: string | null; sale: SaleState; opensAt: string | null; publicAt: string | null; seatsLeft: number | null;
};

function SeatForm({ show }: { show: PublicShow }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <p className="whats-on-status" role="status">{message}</p>;
  return (
    <form
      className="whats-on-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        data.set("showId", show.id);
        startTransition(async () => {
          const result = await requestSeats(data);
          setMessage(result.message);
          if (result.success) setDone(true);
        });
      }}
    >
      <label>Name<input name="name" autoComplete="name" required maxLength={120} /></label>
      <label>Mobile<input name="phone" type="tel" autoComplete="tel" required maxLength={40} /></label>
      <label>Guests<select name="partySize" defaultValue="2">{Array.from({ length: 12 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select></label>
      <label className="whats-on-wide">Email (optional)<input name="email" type="email" autoComplete="email" maxLength={254} /></label>
      <input className="founding-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="button primary" disabled={pending} type="submit">{pending ? "Sending…" : "Request seats"} <span>↗</span></button>
      <p className="whats-on-status" aria-live="polite">{message}</p>
    </form>
  );
}

export function WhatsOnList({ shows }: { shows: PublicShow[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (!shows.length) {
    return (
      <div className="whats-on-empty">
        <p>The first shows will be announced soon.</p>
        <Link className="button primary" href="/#founding">Join the founding list for early access <span>↗</span></Link>
      </div>
    );
  }
  return (
    <ul className="whats-on-list">
      {shows.map((show) => (
        <li key={show.id}>
          {show.image && <Image alt="" height={400} src={show.image} width={600} />}
          <div className="whats-on-body">
            <p className="eyebrow">{show.category}</p>
            <h2>{show.title}</h2>
            <p className="whats-on-when">{show.date} · {show.time}{show.priceNote ? ` · ${show.priceNote}` : ""}</p>
            <p>{show.description}</p>
            {show.sale === "members" && <p className="whats-on-flag">Member presale now. Open to everyone {show.publicAt ? `from ${show.publicAt}` : "soon"}.</p>}
            {show.sale === "not-yet" && <p className="whats-on-flag">Seat requests open {show.opensAt}.</p>}
            {show.sale === "full" && <p className="whats-on-flag">Full. Join the founding list to hear about the next one.</p>}
            {show.seatsLeft !== null && show.sale !== "full" && show.seatsLeft <= 20 && <p className="whats-on-flag">Only {show.seatsLeft} seats left.</p>}
            {(show.sale === "open" || show.sale === "members") && (
              openId === show.id ? <SeatForm show={show} /> : (
                <button className="button primary" onClick={() => setOpenId(show.id)} type="button">Request seats <span>↗</span></button>
              )
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
