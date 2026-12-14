export function torus(canvas) {
  const c = canvas.getContext("2d"),
    { sin, cos, PI } = Math;
  let rot = -0.39,
    tilt = 0.56,
    last;
  function draw() {
    c.setTransform(2, 0, 0, 2, 460, 264);
    c.clearRect(-230, -132, 460, 264);
    function project(x, y, z) {
      const Y = y * sin(tilt) - z * cos(tilt);
      return [
        x * cos(rot) - Y * sin(rot),
        x * sin(rot) + Y * cos(rot),
        y * cos(tilt) + z * sin(tilt),
      ];
    }
    c.lineWidth = 0.85;
    c.font = "italic 15px Georgia";
    c.fillStyle = "#deedff";
    for (const [x, y, label] of [
      [197, -66, "x"],
      [-170, -76, "y"],
      [0, -117, "z"],
    ]) {
      c.strokeStyle = "rgba(225,242,255,.62)";
      c.beginPath();
      c.moveTo(-x * 1.2, -y * 1.2);
      c.lineTo(x, y);
      c.stroke();
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(y, x));
      c.beginPath();
      c.moveTo(-7, -3);
      c.lineTo(0, 0);
      c.lineTo(-7, 3);
      c.stroke();
      c.restore();
      c.fillText(label, x + 7, y + 5);
    }
    const uCount = 84,
      vCount = 36;
    function point(i, j) {
      const u = (i * 2 * PI) / uCount,
        v = (j * 2 * PI) / vCount,
        d = 99 + 47 * cos(v);
      return project(d * cos(u), d * sin(u), 47 * sin(v));
    }
    const faces = [];
    for (let i = 0; i < uCount; i++)
      for (let j = 0; j < vCount; j++) {
        const pts = [
          point(i, j),
          point(i + 1, j),
          point(i + 1, j + 1),
          point(i, j + 1),
        ];
        const [x, y, z] = project(
          cos(((i + 0.5) * 2 * PI) / uCount) *
            cos(((j + 0.5) * 2 * PI) / vCount),
          sin(((i + 0.5) * 2 * PI) / uCount) *
            cos(((j + 0.5) * 2 * PI) / vCount),
          sin(((j + 0.5) * 2 * PI) / vCount),
        );
        if (z < 0) continue;
        faces.push({
          pts,
          depth: pts.reduce((s, p) => s + p[2], 0),
          light: Math.max(0, -x * 0.35 - y * 0.56 + z * 0.62),
        });
      }
    faces.sort((a, b) => a.depth - b.depth);
    for (const { pts, light: l } of faces) {
      c.beginPath();
      for (const p of pts) c.lineTo(p[0], p[1]);
      c.closePath();
      c.fillStyle = "rgb(" + (38 + 53 * l) + "," + (72 + 77 * l) + ",239)";
      c.fill();
      c.strokeStyle = "rgba(219,245,255," + (0.39 + 0.54 * l) + ")";
      c.lineWidth = 0.75;
      c.stroke();
    }
  }
  draw();
  canvas.onpointerdown = (e) => {
    last = e;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (last) {
      rot += (e.clientX - last.clientX) / 140;
      tilt += (e.clientY - last.clientY) / 130;
      last = e;
      draw();
    }
  };
  canvas.onlostpointercapture = () => (last = null);
}
export function graph() {
  const el = document.querySelector("#plot"),
    c = el.getContext("2d");
  const type = +document.querySelector("#chart").value,
    k = +document.querySelector("#slider").value,
    t = (k - 50) / 20;
  const dark = document.documentElement.dataset.theme === "dark";
  const blue = dark ? "#91baff" : "#355bea",
    orange = dark ? "#ffba72" : "#e7651e";
  const X = (x) => 550 + 125 * x,
    Y = (y) => 235 - 57 * y;
  c.clearRect(0, 0, 1100, 400);
  function line(x, y, u, v, color, width = 2) {
    c.beginPath();
    c.moveTo(X(x), Y(y));
    c.lineTo(X(u), Y(v));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  const grid = dark ? "#354258" : "#dfe5f2";
  for (let j = -4; j <= 4; j++) {
    line(j, -4, j, 5, j === 0 ? "#8492ac" : grid);
    line(-5, j, 5, j, j === 0 ? "#8492ac" : grid);
  }
  c.fillStyle = dark ? "#bfcbe3" : "#586784";
  c.font = "20px Onest, sans-serif";
  for (let j = -4; j <= 4; j++) c.fillText(j, X(j) + 4, 260);
  function curve(fn, color) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = 4;
    for (let j = -450; j <= 450; j++) c.lineTo(X(j / 100), Y(fn(j / 100)));
    c.stroke();
  }
  function dot(x, y) {
    c.fillStyle = orange;
    c.beginPath();
    c.arc(X(x), Y(y), 8, 0, 2 * Math.PI);
    c.fill();
  }
  let text = "";
  if (type === 75) {
    const n = 1 + Math.floor(k / 4),
      dx = 2 / n;
    for (let j = 0; j < n; j++) {
      let h = ((j + 1) * dx) ** 2;
      c.fillStyle = "#5272ff42";
      c.fillRect(X(j * dx), Y(h), 125 * dx, 57 * h);
      c.strokeStyle = orange;
      c.lineWidth = 2;
      c.strokeRect(X(j * dx), Y(h), 125 * dx, 57 * h);
    }
    curve((x) => x * x, blue);
    text =
      "y = x² на [0, 2]. Прямоугольников — " +
      n +
      ". Правая сумма ≈ " +
      ((dx ** 3 * n * (n + 1) * (2 * n + 1)) / 6).toFixed(3) +
      ". Интеграл равен 8/3.";
  } else if (type === 52) {
    let n = 1 + 2 * Math.floor(k / 22);
    curve(Math.sin, blue);
    curve((x) => {
      let p = x,
        sum = x;
      for (let i = 3; i <= n; i += 2) {
        p *= (-x * x) / (i * (i - 1));
        sum += p;
      }
      return sum;
    }, orange);
    text =
      "Синим показан sin x, оранжевым — многочлен Тейлора в нуле порядка " +
      n +
      ".";
  } else if (type === 24) {
    const f = (x) => (x === 0 ? 1 : Math.sin(x) / x);
    curve(f, blue);
    dot(t, f(t));
    text =
      "x = " +
      t.toFixed(2) +
      ". " +
      (t
        ? "sin x / x ≈ " + f(t).toFixed(5)
        : "В нуле показано непрерывное продолжение со значением 1.");
  } else if (type === 58) {
    const a = -1.5,
      b = 0.1 + k / 56;
    curve((x) => x * x, blue);
    line(a, a * a, b, b * b, orange, 4);
    dot(a, a * a);
    dot(b, b * b);
    text =
      "Хорда между точками с абсциссами −1,5 и " +
      b.toFixed(2) +
      " лежит над параболой.";
  } else {
    const cube = type === 61,
      x = t * 0.62,
      f = (u) => (cube ? u ** 3 : u ** 2),
      s = cube ? 3 * x * x : 2 * x;
    curve(f, blue);
    curve((u) => f(x) + s * (u - x), orange);
    dot(x, f(x));
    text =
      (cube ? "y = x³. Перегиб в нуле." : "y = x².") +
      " В точке x = " +
      x.toFixed(2) +
      " наклон касательной равен " +
      s.toFixed(2) +
      ".";
  }
  document.querySelector("#legend").textContent = text;
}
