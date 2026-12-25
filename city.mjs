import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const $ = (id) => document.getElementById(id),
  stage = $("stage"),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(38, 1, 0.1, 300);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setClearColor(0x0b1722);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
stage.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = 1.48;
controls.minDistance = 4;
controls.maxDistance = 130;
const light = new T.DirectionalLight(0xffffff, 2);
light.position.set(4, 10, 6);
scene.add(
  light,
  new T.HemisphereLight(0xd9efff, 0x476988, 1.7),
  new T.GridHelper(100, 100, 0x315666, 0x173443),
);
let repo,
  timer,
  buildings = new Map(),
  roads = new T.Group();
scene.add(roads);
function pause() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "▶ Replay";
}
function reset() {
  scheduleDraw();
  const n = Math.ceil(Math.sqrt(buildings.size));
  const k = Math.max(1, 0.92 / camera.aspect);
  camera.position.set((n * 1.25 + 3) * k, (n * 1.3 + 4) * k, (n * 1.7 + 4) * k);
  controls.target.set(0, 1, 0);
  controls.update();
}
function link(a, row) {
  a.href = repo.url + "/commit/" + row[0];
  a.textContent = row[1] + " · " + row[3];
}
function load() {
  pause();
  repo = window.historyData[+$("repo").value];
  if (
    !/^https:\/\/github\.com\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(repo.url)
  )
    throw Error("Invalid exhibit");
  $("title").textContent = repo.url.split("/").pop();
  $("stats").textContent =
    repo.commits + " commits  /  " + repo.frames.length + " snapshots";
  link($("birth"), repo.first);
  $("people").replaceChildren(
    ...repo.authors.map(([s, n]) => {
      const p = document.createElement("p");
      p.textContent = s;
      const count = document.createElement("b");
      count.textContent = n;
      p.append(count);
      return p;
    }),
  );
  $("shared").replaceChildren(
    ...repo.shared.map(([[a, b], count]) => {
      const p = document.createElement("p");
      p.textContent = a + " + " + b + " · " + count;
      return p;
    }),
  );
  if (!repo.shared.length) $("shared").textContent = "No shared paths found";
  $("tags").replaceChildren(
    ...repo.releases.map(([old, current, stat]) => {
      const a = document.createElement("a");
      a.href =
        repo.url +
        "/compare/" +
        encodeURIComponent(old) +
        "..." +
        encodeURIComponent(current);
      a.textContent = old + " → " + current + " · " + stat;
      return a;
    }),
  );
  if (!repo.releases.length)
    $("tags").textContent = repo.tags.join(" · ") || "No tags";
  $("fix").replaceChildren(
    ...repo.fixes
      .slice()
      .reverse()
      .map((row) => {
        const a = document.createElement("a");
        link(a, row);
        return a;
      }),
  );
  if (!repo.fixes.length) $("fix").textContent = "No matching commits";
  buildings.forEach((b) => {
    for (const c of b.children) {
      c.geometry.dispose();
      c.material.dispose();
    }
    scene.remove(b);
    b.geometry.dispose();
    b.material.dispose();
  });
  buildings.clear();
  const paths = [...new Set(repo.frames.flatMap((f) => Object.keys(f.files)))]
    .sort()
    .slice(0, 300);
  const n = Math.ceil(Math.sqrt(paths.length));
  paths.forEach((p, i) => {
    const b = new T.Mesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({
        color: new T.Color().setHSL(
          0.47 + (i / paths.length) * 0.13,
          0.6,
          0.52,
        ),
      }),
    );
    b.position.set(
      1.8 * ((i % n) - (n - 1) / 2),
      0,
      1.8 * (Math.floor(i / n) - (n - 1) / 2),
    );
    const outline = new T.LineSegments(
      new T.EdgesGeometry(b.geometry),
      new T.LineBasicMaterial({
        color: 0xaffff7,
        transparent: true,
        opacity: 0.7,
      }),
    );
    b.add(outline);
    b.name = p;
    buildings.set(p, b);
    scene.add(b);
  });
  reset();
  $("time").max = repo.frames.length - 1;
  $("time").value = $("time").max;
  show();
}
function show() {
  const f = repo.frames[+$("time").value];
  $("date").textContent = f.date + " / " + f.sha.slice(0, 8);
  $("position").textContent =
    1 + Number($("time").value) + " / " + repo.frames.length;
  $("subject").href = repo.url + "/commit/" + f.sha;
  $("subject").textContent = f.title.slice(0, 95);
  const selection = $("file").value;
  $("file").replaceChildren(new Option("All Python files", ""));
  for (const path of Object.keys(f.files).sort())
    if (buildings.has(path)) $("file").add(new Option(path, path));
  if (Object.hasOwn(f.files, selection)) $("file").value = selection;
  buildings.forEach((b, p) => {
    b.visible = Object.hasOwn(f.files, p);
    b.userData.height = Math.max(
      0.2,
      Math.log2(1 + (f.files[p] || 0) / 450) * 0.75,
    );
    b.userData.bytes = f.files[p];
  });
  roads.children.forEach((c) => {
    c.geometry.dispose();
    c.material.dispose();
  });
  roads.clear();
  for (const [p, q] of f.edges) {
    const a = buildings.get(p),
      b = buildings.get(q);
    if (!a || !b) continue;
    const [start, end] = [a, b].map(
      (v) => new T.Vector3(v.position.x, v.userData.height, v.position.z),
    );
    const mid = start.clone().lerp(end, 0.5);
    mid.y = Math.max(start.y, end.y) + 1.1;
    const arc = new T.QuadraticBezierCurve3(start, mid, end);
    const line = new T.Mesh(
      new T.TubeGeometry(arc, 20, 0.018, 5),
      new T.MeshBasicMaterial({ color: 0xffbb62 }),
    );
    line.userData.paths = [p, q];
    roads.add(line);
  }
  focusFile();
}
function focusFile() {
  scheduleDraw();
  const path = $("file").value,
    links = roads.children.filter(
      (c) => !path || c.userData.paths.includes(path),
    );
  const shown = [...buildings.values()].filter((b) => b.visible).length;
  $("detail").textContent = path
    ? path + " · " + buildings.get(path).userData.bytes + " bytes"
    : shown + " Python files · " + roads.children.length + " inferred imports";
  $("roads").textContent = path
    ? links.map((c) => c.userData.paths.join(" → ")).join(" • ") ||
      "No resolved imports"
    : "Select a file to isolate its connections.";
  for (const c of roads.children) c.visible = links.includes(c);
  const neighbors = new Set(links.flatMap((c) => c.userData.paths));
  buildings.forEach((b, p) => {
    b.material.emissive.set(p === path ? 0xbd6400 : 0);
    b.material.transparent = !!path && p !== path && !neighbors.has(p);
    b.material.opacity = b.material.transparent ? 0.15 : 1;
    b.children[0].visible = !b.material.transparent;
  });
}
let down;
renderer.domElement.onpointerdown = (e) => {
  down = [e.clientX, e.clientY];
};
renderer.domElement.onclick = (e) => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
  const r = renderer.domElement.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      (2 * (e.clientX - r.left)) / r.width - 1,
      1 - (2 * (e.clientY - r.top)) / r.height,
    ),
    camera,
  );
  const hit = ray.intersectObjects(
    [...buildings.values()].filter((b) => b.visible),
    false,
  )[0];
  if (!hit) return;
  $("file").value = hit.object.name;
  focusFile();
};
$("file").onchange = focusFile;
$("reset").onclick = () => {
  reset();
  $("file").value = "";
  focusFile();
};
$("time").oninput = () => {
  pause();
  show();
};
$("play").onclick = () => {
  if (timer) {
    pause();
    return;
  }
  if ($("time").value === $("time").max) $("time").value = 0;
  show();
  $("play").textContent = "Ⅱ Pause";
  timer = setInterval(() => {
    $("time").stepUp();
    show();
    if ($("time").value === $("time").max) pause();
  }, 1200);
};
window.historyData.forEach((r, i) =>
  $("repo").add(new Option(r.url.slice(19), i)),
);
$("repo").onchange = load;
new ResizeObserver(() => {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  reset();
}).observe(stage);
let drawing = false;
function scheduleDraw() {
  if (drawing) return;
  drawing = true;
  requestAnimationFrame(() => {
    drawing = false;
    for (const b of buildings.values()) {
      const delta = b.userData.height - b.scale.y;
      if (Math.abs(delta) > 0.005) {
        b.scale.y += delta * 0.15;
        scheduleDraw();
      } else b.scale.y = b.userData.height;
      b.position.y = b.scale.y / 2;
    }
    renderer.render(scene, camera);
  });
}
controls.addEventListener("change", scheduleDraw);
load();
