// Active-tab indicator for the navbar.
// Home's active state is a white ring drawn around the pill. Moving from Home to a
// section "unravels" that ring along a smooth curve into the section's underline.
// Section-to-section moves are a short "pull" with a capped stretch. Going back to
// Home reverses the unravel.

const SPRING = "cubic-bezier(.35,1.5,.65,1)";
const SNAKE_MS = 750;
const PULL_MS = 420;
const PULL_CAP = 24; // how much longer than the longer tab the pulled line may get
const PULL_LAG = 0.06; // the tail starts this fraction of the duration after the head

const ease = {
  io: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t: number) => 1 - (1 - t) ** 3,
};

export type NavIndicator = {
  setActive: (id: string, instant?: boolean) => void;
  relayout: () => void;
  destroy: () => void;
};

export function createNavIndicator(
  nav: HTMLElement,
  path: SVGPathElement,
  line: HTMLElement
): NavIndicator {
  const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>("a"));
  const idOf = (a: HTMLAnchorElement) => a.getAttribute("href")!.slice(1);
  const home = links[0];
  const firstSection = links[1];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let active: string | null = null;
  let raf = 0;
  let g = geom();

  function geom() {
    // the ring sits on the middle of Home's 2px border
    const X = home.offsetLeft + 1;
    const Y = home.offsetTop + 1;
    const W = home.offsetWidth - 2;
    const H = home.offsetHeight - 2;
    const R = H / 2;
    return { X, Y, W, R, yb: Y + H, bx: X + W - R, ring: 2 * (W - 2 * R) + 2 * Math.PI * R };
  }

  // ring (clockwise from Home's right-middle), then a curve down to the baseline at
  // Experience's left edge, then along the baseline to the right end of `sec`
  function pathTo(sec: HTMLElement) {
    const xr = sec.offsetLeft + sec.offsetWidth;
    const mx = g.X + g.W;
    const my = g.Y + g.R;
    const px = firstSection.offsetLeft;
    const py = g.yb;
    const dx = px - mx;
    const dy = py - my;
    path.setAttribute(
      "d",
      `M${mx} ${my} A${g.R} ${g.R} 0 0 1 ${g.bx} ${g.yb} H${g.X + g.R} ` +
        `A${g.R} ${g.R} 0 0 1 ${g.X + g.R} ${g.Y} H${g.bx} A${g.R} ${g.R} 0 0 1 ${mx} ${my} ` +
        `C${mx} ${my + dy * 0.62} ${px - dx * 0.62} ${py} ${px} ${py} H${xr}`
    );
    return path.getTotalLength();
  }

  // show only the part of the path between lengths s and e
  function windowAt(s: number, e: number) {
    const L = path.getTotalLength();
    path.style.strokeDasharray = `${Math.max(0, e - s)} ${L + 10}`;
    path.style.strokeDashoffset = `${-s}`;
  }

  function showRing() {
    cancelAnimationFrame(raf);
    line.style.opacity = "0";
    path.style.opacity = "1";
    pathTo(firstSection);
    windowAt(0, g.ring);
  }

  function showLine(a: HTMLElement, animate: boolean) {
    cancelAnimationFrame(raf);
    path.style.opacity = "0";
    line.style.opacity = "1";
    line.style.transition = animate && !reduce ? `left .5s ${SPRING}, width .5s ${SPRING}` : "none";
    line.style.left = `${a.offsetLeft}px`;
    line.style.width = `${a.offsetWidth}px`;
    line.style.top = `${g.yb - 1}px`;
  }

  // dir 1: Home -> sec (unravel), dir -1: sec -> Home (ravel back up)
  function snake(sec: HTMLElement, dir: 1 | -1) {
    cancelAnimationFrame(raf);
    line.style.opacity = "0";
    path.style.opacity = "1";
    if (reduce) {
      if (dir > 0) showLine(sec, false);
      else showRing();
      return;
    }
    const L = pathTo(sec);
    const s1 = L - sec.offsetWidth;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / SNAKE_MS);
      const k = dir > 0 ? ease.io(t) : ease.io(1 - t);
      windowAt(s1 * k, g.ring + (L - g.ring) * k);
      if (t < 1) raf = requestAnimationFrame(step);
      else if (dir > 0) showLine(sec, false);
      else showRing();
    };
    raf = requestAnimationFrame(step);
  }

  // section -> section: the head leads, the tail follows a beat later
  function pull(a: HTMLElement, b: HTMLElement) {
    cancelAnimationFrame(raf);
    line.style.opacity = "0";
    path.style.opacity = "1";
    const A = { l: a.offsetLeft, r: a.offsetLeft + a.offsetWidth };
    const B = { l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth };
    const x0 = Math.min(A.l, B.l);
    const x1 = Math.max(A.r, B.r);
    path.setAttribute("d", `M${x0} ${g.yb} H${x1}`);
    if (reduce) {
      showLine(b, false);
      return;
    }
    const right = B.l > A.l;
    const cap = Math.max(A.r - A.l, B.r - B.l) + PULL_CAP;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / PULL_MS);
      const h = ease.out(t);
      const k = ease.out(Math.max(0, (t - PULL_LAG) / (1 - PULL_LAG)));
      let s = right ? A.l + (B.l - A.l) * k : A.l + (B.l - A.l) * h;
      let e = right ? A.r + (B.r - A.r) * h : A.r + (B.r - A.r) * k;
      if (e - s > cap) {
        if (right) s = e - cap;
        else e = s + cap;
      }
      windowAt(s - x0, e - x0);
      if (t < 1) raf = requestAnimationFrame(step);
      else showLine(b, false);
    };
    raf = requestAnimationFrame(step);
  }

  function setActive(id: string, instant = false) {
    if (id === active && !instant) return;
    const from = active ? links.find((a) => idOf(a) === active) : undefined;
    const to = links.find((a) => idOf(a) === id);
    if (!to) return;
    active = id;
    g = geom();
    if (instant || !from) {
      if (to === home) showRing();
      else showLine(to, false);
    } else if (from === home) snake(to, 1);
    else if (to === home) snake(from, -1);
    else pull(from, to);
  }

  return {
    setActive,
    relayout: () => active && setActive(active, true),
    destroy: () => cancelAnimationFrame(raf),
  };
}
