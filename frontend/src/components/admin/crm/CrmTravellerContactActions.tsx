"use client";

import { mailtoHref, telHref, whatsappHref } from "@/lib/crm/contactLinks";

export default function CrmTravellerContactActions({
  name,
  phoneE164,
  email,
}: {
  name: string;
  phoneE164: string;
  email?: string;
}) {
  const tel = telHref(phoneE164);
  const wa = whatsappHref(phoneE164);
  const mail = email ? mailtoHref(email) : undefined;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tel ? (
        <a className="crm-icon-btn" href={tel} aria-label={`Call ${name}`}>
          <IconPhone />
        </a>
      ) : null}
      {wa ? (
        <a
          className="crm-icon-btn"
          href={wa}
          target="_blank"
          rel="noreferrer"
          aria-label={`WhatsApp ${name}`}
        >
          <IconChat />
        </a>
      ) : null}
      {mail ? (
        <a className="crm-icon-btn" href={mail} aria-label={`Email ${name}`}>
          <IconMail />
        </a>
      ) : null}
    </div>
  );
}

function IconPhone() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

function IconChat() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.4 8.4 0 1 1 21 11.5z" />
    </svg>
  );
}

function IconMail() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  );
}