import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { createNavIndicator, NavIndicator } from "./navIndicator";

const Navbar = () => {
  const defaultSection = "home";
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const indicator = useRef<NavIndicator | null>(null);

  const [activeSection, setActiveSection] = useState(defaultSection);
  const [lock, setLock] = useState(false);
  const [targetSection, setTargetSection] = useState<string | null>(null);

  const updateNavPosition = useCallback(() => {
    const header = headerRef.current;
    if (!header) return;

    const gap = window.innerWidth <= 768 ? 2 : 8;

    const navHeight = header.offsetHeight;
    const startTop = window.innerHeight - navHeight - gap;
    const endTop = gap;

    const newTop = Math.max(endTop, startTop - window.scrollY);

    header.style.top = `${newTop}px`;
  }, []);

  const handleClick = (section: string) => {
    setActiveSection(section);
    setLock(true);
    setTargetSection(section);

    const targetElement = document.getElementById(section);
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const sections = document.querySelectorAll("section");
      let currentSection = defaultSection;

      sections.forEach((sec) => {
        const top = window.scrollY;
        const offset = sec.offsetTop - 150;
        const height = sec.offsetHeight;
        const id = sec.getAttribute("id");

        if (top >= offset && top < offset + height) {
          currentSection = id || defaultSection;

          if (lock && targetSection && currentSection === targetSection) {
            setLock(false);
            setTargetSection(null);
          }
        }
      });

      if (!lock) {
        setActiveSection(currentSection);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lock, targetSection]);

  useLayoutEffect(() => {
    const isTouchDevice =
      window.matchMedia("(pointer: coarse)").matches;
    if (isTouchDevice) return;

    updateNavPosition();

    let ticking = false;

    const onScroll = () => {
      if (ticking) return;

      ticking = true;

      requestAnimationFrame(() => {
        updateNavPosition();
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateNavPosition);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateNavPosition);
    };
  }, [updateNavPosition]);

  // white ring on Home that unravels into the section underline
  useLayoutEffect(() => {
    if (!navRef.current || !pathRef.current || !lineRef.current) return;
    const ind = createNavIndicator(navRef.current, pathRef.current, lineRef.current);
    indicator.current = ind;
    ind.setActive(defaultSection, true);
    document.fonts?.ready.then(ind.relayout);
    // Phones fire "resize" when the address bar hides or shows while scrolling (mostly near
    // the top of the page, i.e. between Home and Experience). Only the height changes then,
    // and the nav doesn't depend on height, so don't let it cut a running animation short.
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      ind.relayout();
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      ind.destroy();
      indicator.current = null;
    };
  }, []);

  useEffect(() => {
    indicator.current?.setActive(activeSection);
  }, [activeSection]);

  return (
    <header ref={headerRef}>
      <nav ref={navRef}>
        <svg className="nav-snake" aria-hidden="true">
          <path ref={pathRef} />
        </svg>
        <span ref={lineRef} className="nav-line" aria-hidden="true" />
        <a
          href="#home"
          className={`home-button${activeSection === "home" ? " active" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            handleClick("home");
          }}
        >
          Home
        </a>
        <a
          href="#experience"
          className={`section${activeSection === "experience" ? " active" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            handleClick("experience");
          }}
        >
          Experience
        </a>
        <a
          href="#projects"
          className={`section${activeSection === "projects" ? " active" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            handleClick("projects");
          }}
        >
          Projects
        </a>
        <a
          href="#education"
          className={`section${activeSection === "education" ? " active" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            handleClick("education");
          }}
        >
          Education
        </a>
      </nav>
    </header>
  );
};

export default Navbar;