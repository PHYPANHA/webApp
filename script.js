const clickCountElement = document.getElementById("clickCount");
const clickButton = document.getElementById("clickButton");
const resetButton = document.getElementById("resetButton");
const colorButton = document.getElementById("colorButton");
const colorStatus = document.getElementById("colorStatus");

const backgrounds = [
  ["#111827", "#312e81"],
  ["#164e63", "#0f766e"],
  ["#7f1d1d", "#9d174d"],
  ["#1e3a8a", "#6d28d9"],
  ["#14532d", "#0f766e"],
];

let clickCount = 0;
let currentBackground = 0;

clickButton.addEventListener("click", () => {
  clickCount += 1;
  clickCountElement.textContent = String(clickCount);
});

resetButton.addEventListener("click", () => {
  clickCount = 0;
  clickCountElement.textContent = "0";
});

colorButton.addEventListener("click", () => {
  currentBackground = (currentBackground + 1) % backgrounds.length;
  const [startColor, endColor] = backgrounds[currentBackground];
  document.documentElement.style.setProperty("--page-start", startColor);
  document.documentElement.style.setProperty("--page-end", endColor);
  colorStatus.textContent = `Background color ${currentBackground + 1} of ${backgrounds.length}`;
});
