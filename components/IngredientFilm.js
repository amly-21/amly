"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Activity } from "./Loading";
import Image from "next/image";
import { useLanguage } from "../i18n/LanguageProvider";
import { formatWeight } from "../i18n/locale";
const AmlouWorld = dynamic(() => import("./AmlouWorld"), {
  ssr: false,
});
const clamp = (n) => Math.max(0, Math.min(1, n));

export default function IngredientFilm({ size, onSizeChange, products }) {
  const {
    locale,
    t: { film },
  } = useLanguage();
  const section = useRef(null),
    pRef = useRef(0),
    playRef = useRef(false),
    worldReadyRef = useRef(false),
    visible = useRef(true),
    manualScroll = useRef(false),
    [progress, setProgress] = useState(0),
    [playing, setPlaying] = useState(false),
    [reduced, setReduced] = useState(false);
  const [started, setStarted] = useState(false);
  const [worldReady, setWorldReady] = useState(false);
  const recipeVisible = worldReady && (playing || progress > 0);
  function revealWorld() {
    worldReadyRef.current = true;
    setWorldReady(true);
  }
  const index = Math.min(4, Math.floor(progress * 5)),
    chapter = film.chapters[index];
  const chapterTitle = (
    <>
      {chapter.title}
      <br />
      {chapter.lead} <em>{chapter.emphasis}</em>
    </>
  );
  function update(n) {
    const p = clamp(n);
    pRef.current = p;
    setProgress(p);
  }
  function play(value) {
    if (value) setStarted(true);
    playRef.current = value;
    setPlaying(value);
  }
  function positionFor(n) {
    const el = section.current;
    const nav = document.querySelector(".nav").getBoundingClientRect().height;
    return el.offsetTop - nav + n * (el.offsetHeight - innerHeight + nav);
  }
  function skipFilm() {
    play(false);
    manualScroll.current = false;
    const collection = document.getElementById("collection");
    collection.focus({ preventScroll: true });
    collection.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
  }
  function seek(n) {
    setStarted(true);
    manualScroll.current = false;
    play(false);
    update(n);
    window.scrollTo({ top: positionFor(n), behavior: "instant" });
  }
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const motion = () => {
      setReduced(mq.matches);
      if (mq.matches) play(false);
    };
    mq.addEventListener("change", motion);
    const scroll = () => {
      const el = section.current;
      const navRect = document.querySelector(".nav").getBoundingClientRect();
      const nav = navRect.height;
      el.style.setProperty(
        "--film-header-space",
        `${Math.max(nav, navRect.bottom)}px`,
      );
      if (manualScroll.current && !playRef.current) {
        const next =
          scrollY <= 1
            ? 0
            : (scrollY - el.offsetTop + nav) /
              (el.offsetHeight - innerHeight + nav);
        if (!worldReadyRef.current) {
          if (next <= 0 || next >= 1) return;
          setStarted(true);
        }
        update(next);
      }
    };
    const interrupt = (event) => {
      if (event?.target?.closest?.(".language-switcher")) return;
      manualScroll.current = true;
      if (playRef.current) play(false);
    };
    const keyboard = (e) => {
      if (
        [
          "PageDown",
          "PageUp",
          "ArrowDown",
          "ArrowUp",
          "Home",
          "End",
          " ",
        ].includes(e.key) &&
        e.target.tagName !== "BUTTON" &&
        e.target.tagName !== "INPUT"
      )
        interrupt();
    };
    const navigation = (e) => {
      if (e.target.closest('a[href^="#"]')) {
        if (worldReadyRef.current) interrupt();
        else manualScroll.current = false;
      } else if (e.target.closest(".cart-button")) {
        manualScroll.current = false;
        play(false);
      }
    };
    const controlFocus = (e) => {
      if (e.target.closest("button,input,.amlou-world"))
        manualScroll.current = false;
    };
    document.addEventListener("pointerdown", controlFocus);
    document.addEventListener("click", navigation);
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("resize", scroll);
    addEventListener("wheel", interrupt, { passive: true });
    addEventListener("touchstart", interrupt, { passive: true });
    addEventListener("keydown", keyboard);
    const io = new IntersectionObserver(([v]) => {
      visible.current = v.isIntersecting;
    });
    io.observe(section.current);
    let id,
      last = 0,
      lastScroll = -1;
    const frame = (now) => {
      id = requestAnimationFrame(frame);
      const dt = Math.min(now - last, 60);
      last = now;
      if (!playRef.current) {
        if (lastScroll !== window.scrollY) {
          lastScroll = window.scrollY;
          scroll();
        }
        return;
      }
      if (!worldReadyRef.current || !visible.current || document.hidden) return;
      const p = clamp(pRef.current + dt / 48000);
      update(p);
      window.scrollTo({ top: positionFor(p), behavior: "instant" });
      if (p >= 1) play(false);
    };
    id = requestAnimationFrame(frame);
    scroll();
    return () => {
      cancelAnimationFrame(id);
      io.disconnect();
      document.removeEventListener("click", navigation);
      document.removeEventListener("pointerdown", controlFocus);
      mq.removeEventListener("change", motion);
      removeEventListener("scroll", scroll);
      removeEventListener("resize", scroll);
      removeEventListener("wheel", interrupt);
      removeEventListener("touchstart", interrupt);
      removeEventListener("keydown", keyboard);
    };
  }, []);
  const toggle = () => {
    if (playing) {
      play(false);
      return;
    }
    if (progress > 0.995) {
      update(0);
      window.scrollTo({ top: positionFor(0), behavior: "instant" });
    }
    play(true);
  };
  return (
    <section
      ref={section}
      id="fabrication"
      className="ingredient-film"
      aria-label={film.region}
    >
      <div
        className={`film-sticky scene-${index}${playing ? " is-playing" : ""}${recipeVisible ? " is-recipe-visible" : ""}`}
        style={{
          "--film-progress": progress,
          "--scene-progress": progress * 5 - index,
        }}
      >
        <div className="world-studio" aria-hidden="true">
          <div className="world-aura" />
          <div className="world-orbit orbit-one" />
          <div className="world-orbit orbit-two" />
          <div className="film-grain" />
        </div>
        {started && !worldReady && (playing || progress > 0) && <Activity />}
        {started && (
          <AmlouWorld
            progress={progress}
            playing={playing}
            size={size}
            reduced={reduced}
            onFirstFrame={revealWorld}
          />
        )}
        <div className="film-product" aria-hidden={recipeVisible}>
          <Image src="/images/film-mix.webp" alt={film.introPhotoAlt} fill unoptimized preload />
        </div>
        <div className="film-topline">
          <span>
            <i /> {film.atelier}
          </span>
          <button type="button" className="film-skip" onClick={skipFilm}>
            {film.skip}
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M2 2.5v11L11 8zM12 2.5h2v11h-2z" />
            </svg>
          </button>
        </div>
        <div className="film-copy" key={recipeVisible ? index : "product"}>
          <div className="film-eyebrow">
            {recipeVisible ? (
              <>
                {chapter.overline}
                <span> · </span>
                {film.recipe}
              </>
            ) : (
              film.introEyebrow
            )}
          </div>
          {!recipeVisible ? (
            <h1>
              {film.introTitle} <em>{film.introEmphasis}</em>
            </h1>
          ) : index === 0 ? (
            <h1>{chapterTitle}</h1>
          ) : (
            <h2>{chapterTitle}</h2>
          )}
          <p>{recipeVisible ? chapter.description : film.introDescription}</p>
          {index === 4 ? (
            <a
              className="film-cta"
              href="#collection"
              onClick={() => play(false)}
            >
              {film.chooseJar} <span>+</span>
            </a>
          ) : (
            <button className="film-cta" onClick={toggle}>
              <svg
                width="13"
                height="14"
                viewBox="0 0 13 14"
                fill="currentColor"
                aria-hidden="true"
              >
                {playing ? (
                  <path d="M1 1h3v12H1zm7 0h3v12H8z" />
                ) : (
                  <path d="M2 0v14l11-7Z" />
                )}
              </svg>
              {playing ? film.pause : recipeVisible ? film.resume : film.start}
            </button>
          )}
          {recipeVisible && (
            <div className="film-ingredient-note">
              <span /> {chapter.tag}
            </div>
          )}
        </div>
        <div className="film-motif" aria-hidden="true">
          {recipeVisible ? chapter.motif : film.introMotif}
        </div>
        {recipeVisible && (
          <div className="film-caption">
            <span className="caption-line" />
            <span>
              {index === 0 && progress > 0.12
                ? film.groundCaption
                : chapter.caption}
            </span>
          </div>
        )}
        {recipeVisible && (
          <div className="world-interaction-note">
            <span aria-hidden="true">↔</span> {film.drag}
          </div>
        )}
        {index === 4 && (
          <div className="world-formats" aria-label={film.chooseSize}>
            {products.map((p) => (
              <button
                key={p.id}
                onClick={() => onSizeChange(p.size)}
                aria-pressed={size === p.size}
              >
                <bdi>{formatWeight(locale, p.size)}</bdi>
              </button>
            ))}
          </div>
        )}
        <div className="film-bottom">
          <div className="film-controls">
            <button
              className="film-play"
              onClick={toggle}
              aria-label={playing ? film.pauseLabel : film.playLabel}
            >
              <svg
                width="11"
                height="13"
                viewBox="0 0 13 14"
                fill="currentColor"
                aria-hidden="true"
              >
                {playing ? (
                  <path d="M1 1h3v12H1zm7 0h3v12H8z" />
                ) : (
                  <path d="M2 0v14l11-7Z" />
                )}
              </svg>
            </button>
            <span className="film-time" dir="ltr">
              00:{String(Math.floor(progress * 48)).padStart(2, "0")}{" "}
              <span>/ 00:48</span>
            </span>
            {recipeVisible && (
              <span className="film-scroll-note">
                {reduced ? film.explore : film.scroll}
              </span>
            )}
            <span className="film-sound">{film.gesture}</span>
          </div>
          <input
            className="film-scrubber"
            type="range"
            min="0"
            max="1000"
            step="1"
            value={Math.round(progress * 1000)}
            onChange={(e) => seek(Number(e.target.value) / 1000)}
            aria-label={film.progress}
            aria-valuetext={`${chapter.name}, ${Math.round(progress * 100)} %`}
            style={{ "--played": `${progress * 100}%` }}
          />
          <nav className="film-chapters" aria-label={film.steps}>
            {film.chapters.map((c, i) => (
              <button
                key={i}
                onClick={() => seek(i / 5 + 0.002)}
                aria-current={index === i ? "step" : undefined}
                className={index === i ? "active" : index > i ? "visited" : ""}
              >
                <span className="chapter-dot" />
                {c.name}
                <span className="chapter-detail">{c.detail}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
