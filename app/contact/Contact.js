"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Spinner } from "../../components/Loading";
import FAQ from "../../components/FAQ";
import WhatsAppIcon from "../../components/WhatsAppIcon";
import { useLanguage } from "../../i18n/LanguageProvider";
import { contactSchema, relatesToOrder, subjects } from "../../lib/contact";
import { contactUrl, whatsappUrl } from "../../lib/whatsapp";
import styles from "./contact.module.css";

function ContactForm({ copy }) {
  const [values, setValues] = useState({
    name: "",
    phone: "",
    email: "",
    subject: "",
    reference: "",
    message: "",
  });
  const [invalid, setInvalid] = useState([]);
  const locked = useRef(false);
  const [opening, setOpening] = useState(false);
  const relevant = relatesToOrder(values.subject);
  function submit(event) {
    event.preventDefault();
    if (locked.current) return;
    const result = contactSchema.safeParse({
      ...values,
      reference: relevant ? values.reference : undefined,
    });
    if (!result.success) {
      const fields = result.error.issues.map((issue) => String(issue.path[0]));
      setInvalid(fields);
      document.getElementById("contact-" + fields[0])?.focus();
      return;
    }
    locked.current = true;
    setOpening(true);
    window.open(contactUrl(result.data, copy), "_blank", "noopener,noreferrer");
    window.setTimeout(() => {
      locked.current = false;
      setOpening(false);
    }, 1800);
  }
  function field(key, type = "text", autoComplete = "off") {
    const error = invalid.includes(key);
    const required = key !== "email" && key !== "reference";
    const id = "contact-" + key;
    const props = {
      id,
      required,
      value: values[key],
      autoComplete,
      "aria-invalid": error,
      "aria-describedby": error ? id + "-error" : undefined,
      onChange: (event) => {
        setValues({ ...values, [key]: event.target.value });
        setInvalid((previous) =>
          previous.filter(
            (k) => k !== key && !(key === "subject" && k === "reference"),
          ),
        );
      },
    };
    return (
      <div className={styles.field}>
        <label htmlFor={id}>
          {copy.labels[key]}
          {!required && " (" + copy.optional + ")"}
        </label>
        {key === "subject" ? (
          <select {...props}>
            <option value="">{copy.choose}</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {copy.subjects[s]}
              </option>
            ))}
          </select>
        ) : key === "message" ? (
          <>
            <textarea {...props} rows={4} maxLength={1000} />
            <small dir="ltr">{values.message.length} / 1000</small>
          </>
        ) : (
          <input
            {...props}
            type={type}
            dir={type === "text" ? undefined : "ltr"}
            disabled={key === "reference" && !relevant}
          />
        )}
        {error && (
          <span role="alert" id={id + "-error"}>
            {copy.errors[key]}
          </span>
        )}
      </div>
    );
  }
  return (
    <form noValidate onSubmit={submit} className={styles.form}>
      <h2>{copy.heading}</h2>
      <div className={styles.pair}>
        {field("name", "text", "name")}
        {field("phone", "tel", "tel")}
      </div>
      {field("email", "email", "email")}
      {field("subject")}
      <div className={styles.reference} aria-hidden={!relevant}>
        <div>{field("reference")}</div>
      </div>
      {field("message")}
      <button className={`home-btn ${styles.submit}`} disabled={opening}>
        {opening ? (
          <Spinner label={copy.opening} />
        ) : (
          <>
            <WhatsAppIcon size={23} />
            {copy.submit}
          </>
        )}
      </button>
      <p>{copy.note}</p>
    </form>
  );
}

export default function Contact() {
  const {
    locale,
    t: { contact: c },
  } = useLanguage();
  const arrow = <span aria-hidden="true">{locale === "ar" ? "↖" : "↗"}</span>;
  return (
    <div className={`home-store ${styles.page}`}>
      <section className={styles.split}>
        <div className={styles.photo}>
          <div className="eyebrow">{c.label}</div>
          <h1>
            {c.start} <em>{c.end}</em>
          </h1>
          <a
            className="home-btn outline"
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
          >
            <WhatsAppIcon size={23} />
            {c.direct}
            {arrow}
          </a>
          <Image
            src="/images/ritual-mint-tea.png"
            alt=""
            width={900}
            height={620}
            preload
            sizes="(max-width:760px) 92vw, 43vw"
          />
        </div>
        <ContactForm copy={c} />
      </section>
      <section className="home-faq" id="faq">
        <div className="home-heading">
          <h2>{c.faq}</h2>
          <p>{c.intro}</p>
        </div>
        <FAQ items={c.items} />
        <p className={styles.more}>{c.more}</p>
        <a
          className="home-btn outline"
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
        >
          <WhatsAppIcon size={21} />
          {c.write} {arrow}
        </a>
      </section>
    </div>
  );
}
