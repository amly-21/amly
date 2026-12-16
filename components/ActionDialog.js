"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "../i18n/LanguageProvider";

const ActionContext = createContext(null);

export function useActionDialog() {
  return useContext(ActionContext);
}

export default function ActionDialogProvider({ children }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const dialog = useRef(null);
  const pending = useRef(null);
  const [action, setAction] = useState(null);

  const ask = useCallback((options) => new Promise((resolve) => {
    pending.current?.(false);
    pending.current = resolve;
    setAction(options);
  }), []);

  const finish = useCallback((accepted) => {
    dialog.current?.close();
    pending.current?.(accepted);
    pending.current = null;
    setAction(null);
  }, []);

  useEffect(() => {
    if (action) dialog.current.showModal();
  }, [action]);
  useEffect(() => () => finish(false), [pathname, finish]);

  return <ActionContext.Provider value={ask}>
    {children}
    {action && <dialog className="action-dialog" ref={dialog} role="alertdialog"
      aria-labelledby="action-heading" aria-describedby="action-description" data-danger={!!action.danger}
      onCancel={(event) => { event.preventDefault(); finish(false); }}
      onClick={(event) => { if (event.target === event.currentTarget) finish(false); }}>
      <div className="action-card">
        <div className="action-top">
          <span className="action-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d={action.danger ? "M12 7v6m0 3v.2" : "M12 11v5m0-9v.2"} />
            </svg>
          </span>
          <button type="button" aria-label={t.header.close} onClick={() => finish(false)}>×</button>
        </div>
        <h2 id="action-heading">{action.title}</h2>
        <div id="action-description">
          <p>{action.message}</p>
          {!!action.items?.length && <ul>{action.items.map((item, index) =>
            <li key={index}><bdi>{item}</bdi></li>)}</ul>}
        </div>
        <div className="action-buttons">
          <button type="button" onClick={() => finish(false)}>{action.accept ? t.admin.goBack : t.header.close}</button>
          {action.accept && <button className="action-accept" type="button" onClick={() => finish(true)}>{action.accept}</button>}
        </div>
      </div>
    </dialog>}
  </ActionContext.Provider>;
}
