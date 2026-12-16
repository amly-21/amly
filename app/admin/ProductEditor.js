"use client";

import { useActionDialog } from "../../components/ActionDialog";

import { useId, useEffect, useRef, useState, useTransition } from "react";
import { ActionLink as Link, Spinner, Activity } from "../../components/Loading";
import { useRouter } from "next/navigation";
import { productDefaults } from "../../lib/product-copy";
import { productErrors, productValues } from "../../lib/product-validation";
import { imageOrder } from "../../lib/rules";
import { dictionaries, formatNumber, interpolate } from "../../i18n/locale";
import { AdminImage, useAdminCopy } from "./interface";

const blankVariant = { sku: "", sizeValue: "", sizeUnit: "G", price: "", compareAtPrice: "", stock: 0, active: true };
const blankProduct = { category: "AMLOU", slug: "", titleFr: "", titleAr: "", descriptionFr: "", descriptionAr: "", featured: false };

async function request(path, method, value) {
  const response = await fetch("/api/admin/catalog/" + path, {
    method, ...(value && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { fields: data.fields });
  return data;
}

function uploadFile(path, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/catalog/" + path);
    xhr.responseType = "json";
    xhr.timeout = 90_000;
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => xhr.status === 200 ? resolve(xhr.response) : reject(new Error(xhr.response?.error));
    xhr.onerror = xhr.ontimeout = () => reject(new Error("unavailable"));
    xhr.send(file);
  });
}

const imageTypes = ["image/jpeg", "image/png", "image/webp"];
function invalidImage(file) {
  return !imageTypes.includes(file.type) || !file.size || file.size > 4 * 1024 * 1024;
}

function LocalPreview({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url && <img className="admin-preview" src={url} alt={file.name} />;
}

function useFormFeedback() {
  const root = useRef(null);
  const [feedback, setMessage] = useState(null);
  const [attempt, setAttempt] = useState(0);
  function setFeedback(code) {
    setMessage(code);
    if (code && code !== "saved") setAttempt((n) => n + 1);
  }
  useEffect(() => {
    if (!attempt) return;
    const target = root.current?.querySelector('[aria-invalid="true"]:enabled')
      ?? root.current?.querySelector('[role="alert"]');
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [attempt]);
  return { root, feedback, setFeedback };
}

function Field({ label, value, onChange, area, error, ...props }) {
  const errorId = useId();
  const Element = area ? "textarea" : "input";
  return <label>{label}
    <Element value={value} onChange={(event) => onChange(event.target.value)}
      aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} {...props} />
    {error && <span className="field-error" id={errorId}>{error}</span>}
  </label>;
}

function FilePicker({ label, error, ...props }) {
  const errorId = useId();
  return <label>{label}
    <input type="file" accept={imageTypes.join(",")} aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined} {...props} />
    {error && <span className="field-error" id={errorId}>{error}</span>}
  </label>;
}

export default function ProductEditor({ initial }) {
  const { copy, locale } = useAdminCopy();
  const ask = useActionDialog();
  const router = useRouter();
  const [fields, setFields] = useState(() => Object.fromEntries(Object.entries(blankProduct).map(([key, fallback]) => [key, initial?.[key] ?? fallback])));
  const [manual, setManual] = useState(() => {
    const defaults = productDefaults(initial ?? {});
    return Object.fromEntries(Object.keys(defaults).map((key) =>
      [key, !!initial?.[key] && initial[key] !== defaults[key]]));
  });
  const defaults = productDefaults(fields);
  const [variants, setVariants] = useState(initial?.variants ?? [blankVariant]);
  const [keys, setKeys] = useState(() => variants.map((item, i) => item.id ?? i));
  const nextKey = useRef(keys.length);
  const revision = useRef(initial?.revision);
  const [status, setStatus] = useState(initial?.status ?? "DRAFT");
  const { root, feedback, setFeedback } = useFormFeedback();
  const [validated, setValidated] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const values = productValues(fields, variants, revision.current);
  const errors = { ...serverErrors, ...(validated ? productErrors(values) : {}) };
  function clearConflict(path) {
    if (serverErrors[path]) setServerErrors((old) => {
      const next = { ...old };
      delete next[path];
      return next;
    });
  }
  const [saving, setBusy] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const busy = saving || navigating;
  const [pending, setPending] = useState([]);
  const [progress, setProgress] = useState(0);
  const [created, setCreated] = useState(null);
  const id = initial?.id;
  const path = id ? id + "/" : "";
  useEffect(() => {
    try {
      if (id && sessionStorage.getItem("amlou-product-created") === id) {
        sessionStorage.removeItem("amlou-product-created");
        setFeedback("saved");
      }
    } catch {}
  }, [id]);
  function field(key) {
    return { value: fields[key], error: copy[errors[key]], onChange(value) {
      clearConflict(key);
      if (key === "titleFr" && !manual.slug) clearConflict("slug");
      if (Object.hasOwn(defaults, key)) setManual((old) => ({ ...old, [key]: true }));
      setFields((old) => {
        const next = { ...old, [key]: value };
        if (key === "titleFr" || key === "titleAr") {
          for (const [name, generated] of Object.entries(productDefaults(next))) {
            if (!manual[name]) next[name] = generated;
          }
        }
        return next;
      });
    } };
  }

  function generateButton(key) {
    return <button type="button" className="admin-secondary admin-fit"
      disabled={!defaults[key] || !manual[key]} onClick={() => {
        clearConflict(key);
        setManual((old) => ({ ...old, [key]: false }));
        setFields((old) => ({ ...old, [key]: defaults[key] }));
      }}>{copy.generate}</button>;
  }

  async function perform(operation) {
    setBusy(true);
    setFeedback(null);
    try {
      await operation();
      setFeedback("saved");
    } catch (error) {
      if (error.fields) setServerErrors(error.fields);
      setFeedback(Object.hasOwn(copy, error.message) ? error.message : "unavailable");
    } finally {
      setBusy(false);
    }
  }

  function chooseFiles(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (pending.length + files.length > 12) return setFeedback("imageCount");
    if (files.some(invalidImage)) return setFeedback("badImage");
    setFeedback(null);
    setPending([...pending, ...files]);
  }

  async function save(event) {
    event.preventDefault();
    if (created || busy) return;
    setValidated(true);
    setServerErrors({});
    const invalid = productErrors(values);
    if (Object.keys(invalid).length) {
      setFeedback(invalid.form ?? "checkFields");
      return;
    }
    await perform(async () => {
      const result = await request(path, "POST", { ...values, revision: revision.current });
      if (id) {
        revision.current = result.updatedAt;
        const ids = new Map(result.variants.map(({ sku, id }) => [sku, id]));
        setVariants(variants.map((variant) => ({ ...variant, id: ids.get(variant.sku.trim().toUpperCase()) })));
        startNavigation(() => router.refresh());
      } else {
        setCreated(result.id);
        for (const [index, file] of pending.entries()) {
          try {
            await uploadFile(result.id + "/images/", file, (fraction) =>
              setProgress((index + fraction) / pending.length));
          } catch (error) {
            throw new Error(Object.hasOwn(copy, error.message) ? error.message : "imageUploadFailed");
          }
        }
        try { sessionStorage.setItem("amlou-product-created", result.id); } catch {}
        startNavigation(() => router.replace(`/admin/products/${result.id}/`));
      }
    });
  }

  async function changeStatus(next) {
    if (next === "ARCHIVED" && !await ask({
      title: copy.archive, message: copy.confirmArchive, accept: copy.archive, danger: true,
    })) return;
    if (next === "DRAFT" && status === "PUBLISHED" && !await ask({
      title: copy.unpublish, message: copy.confirmUnpublish, accept: copy.unpublish,
    })) return;
    perform(async () => {
      const result = await request(path + "status/", "PATCH", { status: next, revision: revision.current });
      revision.current = result.updatedAt;
      setStatus(result.status);
      startNavigation(() => router.refresh());
    });
  }

  function variantField(index, key) {
    const path = `variants.${index}.${key}`;
    return {
      value: variants[index][key], error: copy[errors[path]],
      onChange: (value) => {
        clearConflict(path);
        setVariants((all) => all.map((item, i) => i === index ? { ...item, [key]: value } : item));
      },
    };
  }

  return <>
    {busy && <Activity label={created && pending.length && saving ? copy.uploading : copy.working} />}
    <Link className="admin-back" href="/admin/products/">{copy.back}</Link>
    <div className="admin-title"><h1>{id ? copy.edit : copy.new}</h1>
      <span className="admin-status" data-status={status}>{copy[status]}</span>
    </div>
    {id && <div className="admin-actions admin-status-actions">
      {status === "DRAFT" && <button className="admin-primary" disabled={busy} onClick={() => changeStatus("PUBLISHED")}>{copy.publish}</button>}
      {status !== "DRAFT" && <button className="admin-secondary" disabled={busy} onClick={() => changeStatus("DRAFT")}>{status === "ARCHIVED" ? copy.restore : copy.unpublish}</button>}
      {status !== "ARCHIVED" && <button className="admin-secondary admin-danger" disabled={busy} onClick={() => changeStatus("ARCHIVED")}>{copy.archive}</button>}
    </div>}
    <form ref={root} onSubmit={save} noValidate className="admin-stack">
      <fieldset disabled={busy || !!created} className="admin-panel admin-stack">
        <legend>{copy.details}</legend>
        <p>{copy.autoHelp}</p>
        <div className="admin-two">
          {["Fr", "Ar"].map((suffix) => <fieldset className="admin-stack admin-language-fields" key={suffix}>
            <legend>{copy[suffix.toLowerCase()]}</legend>
            <Field label={copy.title} lang={suffix.toLowerCase()} dir={suffix === "Ar" ? "rtl" : "ltr"} maxLength={120} required {...field("title" + suffix)} />
            <Field label={copy.description} lang={suffix.toLowerCase()} dir={suffix === "Ar" ? "rtl" : "ltr"} maxLength={3000} required area rows={4} {...field("description" + suffix)} />
            {generateButton("description" + suffix)}
          </fieldset>)}
        </div>
        <Field label={copy.slug} dir="ltr" maxLength={100} required {...field("slug")} />
        <div className="admin-actions">
          {generateButton("slug")}
          {fields.slug && <bdi dir="ltr">/products/{fields.slug}/</bdi>}
        </div>
        <label>{dictionaries[locale].catalog.category}
          <select value={fields.category} onChange={(e) => field("category").onChange(e.target.value)}>
            {Object.entries(dictionaries[locale].catalog.categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="admin-check"><input type="checkbox" checked={fields.featured} onChange={(e) => field("featured").onChange(e.target.checked)} />{copy.featured}</label>
      </fieldset>
      <fieldset disabled={busy || !!created} className="admin-panel admin-stack">
        <legend>{copy.variants}</legend>
        {variants.map((variant, index) => <fieldset className="admin-variant" key={keys[index]}>
          <legend>{interpolate(copy.variant, { number: formatNumber(locale, index + 1) })}</legend>
          <div className="admin-variant-grid">
            <Field label={copy.sku} dir="ltr" required maxLength={64} {...variantField(index, "sku")} />
            <Field label={copy.size} dir="ltr" required inputMode="decimal" {...variantField(index, "sizeValue")} />
            <label>{copy.unit}<select value={variant.sizeUnit} onChange={(e) => variantField(index, "sizeUnit").onChange(e.target.value)}>
              <option value="G">{locale === "ar" ? "غ" : "g"}</option><option value="KG">{locale === "ar" ? "كغ" : "kg"}</option>
              <option value="ML">{locale === "ar" ? "مل" : "ml"}</option>
            </select></label>
            <Field label={copy.price} dir="ltr" required inputMode="decimal" {...variantField(index, "price")} />
            <Field label={copy.compare} dir="ltr" inputMode="decimal" {...variantField(index, "compareAtPrice")} />
            <Field label={copy.stock} dir="ltr" required inputMode="numeric" {...variantField(index, "stock")} />
          </div>
          <div className="admin-actions">
            <label className="admin-check"><input type="checkbox" checked={variant.active}
              onChange={(e) => variantField(index, "active").onChange(e.target.checked)} />{copy.active}</label>
            <button className="admin-danger" type="button" disabled={variants.length <= 1} onClick={async () => {
              if (!await ask({
                title: copy.removeVariant, message: copy.confirmVariant, items: variant.sku ? [variant.sku] : [],
                accept: copy.removeVariant, danger: true,
              })) return;
              setServerErrors({});
              setVariants(variants.filter((_, i) => i !== index));
              setKeys(keys.filter((_, i) => i !== index));
            }}>{copy.removeVariant}</button>
          </div>
        </fieldset>)}
        <button className="admin-secondary admin-fit" type="button" disabled={variants.length >= 30} onClick={() => {
          setVariants([...variants, blankVariant]);
          setKeys([...keys, nextKey.current++]);
        }}>{copy.addVariant}</button>
      </fieldset>
      {!id && <fieldset disabled={busy || !!created} className="admin-panel admin-stack">
        <legend>{copy.images}</legend>
        <p>{copy.imageHelp} {copy.firstImage}</p>
        <FilePicker label={copy.chooseImages} multiple disabled={pending.length >= 12} onChange={chooseFiles}
          error={["badImage", "imageCount"].includes(feedback) ? copy[feedback] : null} />
        <div className="admin-images">
          {pending.map((file, index) => <div key={index} className="admin-image-card admin-stack">
            <LocalPreview file={file} />
            <bdi>{file.name}</bdi>
            {index === 0 && <strong>{copy.primary}</strong>}
            <button type="button" className="admin-danger admin-fit" onClick={() => {
              setPending(pending.filter((_, i) => i !== index));
              setFeedback(null);
            }}>{copy.remove}</button>
          </div>)}
        </div>
        {busy && created && pending.length > 0 && <label>{copy.uploading}
          <progress max={1} value={progress} />
        </label>}
      </fieldset>}
      <div className="admin-actions">
        {created && !busy ? <Link className="admin-primary" href={`/admin/products/${created}/`}>{copy.edit}</Link>
          : <button className="admin-primary" disabled={busy}>{busy ? <Spinner label={copy.working} /> : copy.save}</button>}
        <Link className="admin-secondary admin-return" href="/admin/products/">
          <span aria-hidden="true">{locale === "ar" ? "→" : "←"}</span>
          {copy.back}
        </Link>
        {feedback && (feedback !== "checkFields" || Object.keys(errors).length > 0) && <p tabIndex={-1} role={feedback === "saved" ? "status" : "alert"} className={feedback === "saved" ? "admin-success" : "admin-error"}>{created && feedback !== "saved" && copy.draftUploadFailed + " "}{copy[feedback]}</p>}
      </div>
    </form>
    {id && <ImageEditor path={path + "images/"} initial={initial.images} />}
  </>;
}

function ImageEditor({ path, initial }) {
  const { copy, locale } = useAdminCopy();
  const ask = useActionDialog();
  const [images, setImages] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [progress, setProgress] = useState(0);
  const { root, feedback, setFeedback } = useFormFeedback();
  const [checkAlt, setCheckAlt] = useState(false);
  const [fileTarget, setFileTarget] = useState(null);
  function fileError(id) {
    return fileTarget === id && ["badImage", "imageCount"].includes(feedback) ? copy[feedback] : null;
  }
  function edit(next) {
    setFeedback(null);
    setDirty(true);
    setImages(next);
  }
  async function perform(action) {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await action();
      setImages(result.images);
      setDirty(false);
      setFeedback("saved");
    } catch (error) {
      setFeedback(Object.hasOwn(copy, error.message) ? error.message : "unavailable");
    } finally {
      setBusy(false);
    }
  }
  async function upload(event, id) {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = "";
    if (!files.length || (id && !await ask({
      title: copy.replace, message: copy.confirmReplace, items: [files[0].name], accept: copy.replace,
    }))) return;
    setFileTarget(id);
    if (!id && images.length + files.length > 12) {
      setFeedback("imageCount");
      return;
    }
    if (files.some(invalidImage)) {
      setFeedback("badImage");
      return;
    }
    await perform(async () => {
      let result;
      for (const file of files) {
        const url = URL.createObjectURL(file);
        setProgress(0);
        setPreview(url);
        try {
          result = await uploadFile(path + (id ? id + "/" : ""), file, setProgress);
          setImages(result.images);
        } finally {
          setPreview(null);
          URL.revokeObjectURL(url);
        }
      }
      return result;
    });
  }
  function move(index, offset) {
    const target = index + offset;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    edit(next);
  }
  function save() {
    const values = { primary: images.find((image) => image.primary)?.id, images: images.map(({ id, altFr, altAr }) => ({ id, altFr, altAr })) };
    setCheckAlt(true);
    if (!imageOrder.safeParse(values).success) {
      setFeedback("checkFields");
      return;
    }
    perform(() => request(path, "PATCH", values));
  }
  return <fieldset ref={root} disabled={busy} className="admin-panel admin-stack admin-image-editor">
    <legend>{copy.images}</legend>
    {busy && <Activity label={preview ? copy.uploading : copy.working} />}
    <p>{copy.imageHelp} {copy.primaryHelp}</p>
    {dirty && <p role="status">{copy.saveImageChanges}</p>}
    <FilePicker label={copy.chooseImages} multiple disabled={dirty || images.length >= 12}
      error={fileError()} onChange={(e) => upload(e)} />
    {preview && <div className="admin-upload" role="status">
      <img src={preview} alt={copy.uploadPreview} />
      <progress max={1} value={progress} aria-label={copy.uploading} />
      <span>{copy.uploading} <bdi>{formatNumber(locale, Math.round(progress * 100))}%</bdi></span>
    </div>}
    <div className="admin-images">
      {images.map((image, index) => <fieldset key={image.id} className="admin-image-card admin-stack">
        <legend>{interpolate(copy.image, { number: formatNumber(locale, index + 1) })}</legend>
        <AdminImage image={image} className="admin-preview" />
        <Field label={copy.altFr} value={image.altFr} error={checkAlt && !image.altFr.trim() ? copy.fieldRequired : null} maxLength={120} lang="fr" dir="ltr"
          onChange={(altFr) => edit(images.map((item) => item.id === image.id ? { ...item, altFr } : item))} />
        <Field label={copy.altAr} value={image.altAr} error={checkAlt && !image.altAr.trim() ? copy.fieldRequired : null} maxLength={120} lang="ar" dir="rtl"
          onChange={(altAr) => edit(images.map((item) => item.id === image.id ? { ...item, altAr } : item))} />
        <div className="admin-actions">
          <button type="button" disabled={image.primary} onClick={() => edit(images.map((item) => ({ ...item, primary: item.id === image.id })))}>
            {image.primary ? copy.primary : copy.makePrimary}
          </button>
          <button type="button" disabled={index === 0} aria-label={copy.up} onClick={() => move(index, -1)}>↑</button>
          <button type="button" disabled={index + 1 === images.length} aria-label={copy.down} onClick={() => move(index, 1)}>↓</button>
        </div>
        <FilePicker label={copy.replace} error={fileError(image.id)} disabled={dirty} onChange={(e) => upload(e, image.id)} />
        <button className="admin-danger admin-fit" type="button" disabled={dirty} onClick={async () => {
          if (await ask({
            title: interpolate(copy.image, { number: formatNumber(locale, index + 1) }),
            message: copy.confirmImage, accept: copy.remove, danger: true,
          })) perform(() => request(path + image.id + "/", "DELETE"));
        }}>{copy.remove}</button>
      </fieldset>)}
    </div>
    {!!images.length && <button className="admin-primary admin-fit" type="button" disabled={!dirty} onClick={save}>{copy.saveImages}</button>}
    {feedback && <p tabIndex={-1} role={feedback === "saved" ? "status" : "alert"} className={feedback === "saved" ? "admin-success" : "admin-error"}>{copy[feedback]}</p>}
  </fieldset>;
}
