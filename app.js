const checklistItems = [
  { title: "Radio satellite", detail: "Batterie, connectique et test d'appel", checked: true },
  { title: "Réserve d'eau", detail: "Minimum 8 litres pour 4 jours", checked: true },
  { title: "Téléphone et GPS", detail: "Charge complète et cartographie hors ligne", checked: false },
  { title: "Trousse médicale", detail: "Contrôle des doses et dates de péremption", checked: false },
  { title: "Équipement thermique", detail: "Protection solaire et hydratation", checked: false },
  { title: "Robot QrX16", detail: "Niveau batterie, pneus et système d'arrêt", checked: false },
];

const timelineItems = [
  { time: "06:30", title: "Bilan physiologique", detail: "Hydratation · Température · Sommeil", state: "done" },
  { time: "08:00", title: "Maintenance solaire", detail: "Nettoyage et contrôle des panneaux", state: "done" },
  { time: "12:30", title: "Pause obligatoire", detail: "Repos thermique dans le camp", state: "alert" },
  { time: "15:00", title: "Tests techniques", detail: "Éolienne · Radio · QrX16", state: "normal" },
  { time: "18:30", title: "Bilan de fin de journée", detail: "Transmission au Star Command", state: "normal" },
];

const views = document.querySelectorAll(".view");
const navButtons = document.querySelectorAll("[data-view]");
const title = document.getElementById("page-title");
const titles = {
  cockpit: "Bonjour, Explorateur",
  checklist: "Préparation de sortie",
  missions: "Planification",
  vigilance: "Télé-assistance"
};

function switchView(viewName) {
  views.forEach((view) => view.classList.toggle("active", view.id === `${viewName}-view`));
  navButtons.forEach((button) => button.classList.toggle("active", button.dataset.view === viewName));
  title.textContent = titles[viewName] || titles.cockpit;
}

navButtons.forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));

function renderChecklist() {
  const container = document.getElementById("checklist");
  container.innerHTML = checklistItems.map((item, index) => `
    <label class="check-item">
      <input type="checkbox" ${item.checked ? "checked" : ""} data-index="${index}">
      <span class="check-box">✓</span>
      <span class="check-copy"><strong>${item.title}</strong><span>${item.detail}</span></span>
      <span class="check-status">${item.checked ? "OK" : "À faire"}</span>
    </label>
  `).join("");

  container.querySelectorAll("input").forEach((input) => {
    input.addEventListener("change", () => {
      const index = Number(input.dataset.index);
      checklistItems[index].checked = input.checked;
      input.closest(".check-item").querySelector(".check-status").textContent = input.checked ? "OK" : "À faire";
      updateChecklistCount();
    });
  });
  updateChecklistCount();
}

function updateChecklistCount() {
  const completed = checklistItems.filter((item) => item.checked).length;
  document.getElementById("completed-count").textContent = completed;
  document.getElementById("total-count").textContent = checklistItems.length;
}

function renderTimeline() {
  const container = document.getElementById("timeline");
  container.innerHTML = timelineItems.map((item, index) => `
    <div class="timeline-item ${item.state}">
      <span class="timeline-time">${item.time}</span>
      <span class="timeline-line"></span>
      <div class="timeline-content">
        <div><strong>${item.title}</strong><span>${item.detail}</span></div>
        <button class="task-toggle" type="button" data-task="${index}" aria-label="Changer l'état">${item.state === "done" ? "✓" : "○"}</button>
      </div>
    </div>
  `).join("");

  container.querySelectorAll("[data-task]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = timelineItems[Number(button.dataset.task)];
      item.state = item.state === "done" ? "normal" : "done";
      renderTimeline();
      showToast(item.state === "done" ? "Tâche validée" : "Tâche remise en attente");
    });
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2600);
}

document.getElementById("complete-departure").addEventListener("click", () => {
  const ready = checklistItems.every((item) => item.checked);
  showToast(ready ? "Préparation validée · Départ autorisé" : "Attention · Des vérifications restent à réaliser");
});

document.getElementById("add-task").addEventListener("click", () => {
  timelineItems.push({ time: "19:00", title: "Nouvelle opération", detail: "Tâche ajoutée depuis le cockpit", state: "normal" });
  renderTimeline();
  showToast("Nouvelle tâche ajoutée");
});

const modal = document.getElementById("modal-backdrop");
document.getElementById("forecast-button").addEventListener("click", () => {
  document.getElementById("forecast").innerHTML = [
    ["Maintenant", "47°", "UV 11+"],
    ["16h", "45°", "Vent 18"],
    ["20h", "29°", "Vent 9"],
    ["Minuit", "22°", "Sec"]
  ].map(([time, temp, detail]) => `<div><span>${time}</span><strong>${temp}</strong><small>${detail}</small></div>`).join("");
  modal.classList.add("open");
});
document.getElementById("modal-close").addEventListener("click", () => modal.classList.remove("open"));
modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.classList.remove("open");
});

document.getElementById("alert-button").addEventListener("click", () => {
  showToast("2 alertes : serpent détecté · risque thermique élevé");
});

const testOrbit = document.getElementById("test-orbit");
const testButton = document.getElementById("start-test");
testButton.addEventListener("click", () => {
  if (testOrbit.classList.contains("running")) return;
  testOrbit.classList.add("running");
  testButton.textContent = "Réagissez";
  document.getElementById("test-instruction").textContent = "Touchez le cercle dès qu'il change de couleur.";
  setTimeout(() => {
    testOrbit.classList.remove("running");
    testButton.textContent = "Validé";
    document.getElementById("test-instruction").textContent = "Réaction correcte · Niveau de vigilance stable";
    document.getElementById("tests-valides").textContent = "4 / 4";
    showToast("Test de vigilance envoyé au QG");
  }, 4000);
});

renderChecklist();
renderTimeline();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
