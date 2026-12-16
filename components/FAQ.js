"use client";
import { useId, useState } from "react";
import styles from "./FAQ.module.css";

export default function FAQ({ items }) {
  const id = useId();
  const [open, setOpen] = useState(-1);
  return (
    <div>
      {items.map(([question, answer], index) => {
        const expanded = open === index;
        const panel = id + "-" + index;
        return (
          <div className={styles.row} key={panel}>
            <h3>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panel}
                onClick={() => setOpen(expanded ? -1 : index)}
              >
                {question}
                <span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button>
            </h3>
            <div id={panel} aria-hidden={!expanded}>
              <div>
                <p>{answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
