console.log("DLsite Clean View 起動！");

const CARD_SELECTOR = [
  ".c-mediaBlock",
  ".c-mediaBlockHorizontal",
  "[class*='worklist_item']",
  "li.search_result_img_box_inner",
  "#search_result_list li",
  "#search_result_list tr",
  "[class*='work_item']"
].join(", ");

let state = {
  hiddenWorks: [],
  hiddenCircles: [],
  showHidden: false
};

function extractId(href, key) {
  if (!href) return null;
  const m = href.match(new RegExp(key + "/([A-Za-z0-9]+)"));
  return m ? m[1] : null;
}

function getCardInfo(card) {
  const workLink = card.querySelector('a[href*="/product_id/"]');
  if (!workLink) return null;
  const workId = extractId(workLink.getAttribute("href"), "product_id");
  if (!workId) return null;

  const circleLink = card.querySelector('a[href*="/maker_id/"]');
  const circleId = circleLink ? extractId(circleLink.getAttribute("href"), "maker_id") : null;
  return { workId, circleId };
}

function saveState(cb) {
  chrome.storage.local.set(state, cb);
}

let isApplying = false;

function applyAll() {
  if (isApplying) return;
  isApplying = true;
  try {
    const cards = document.querySelectorAll(CARD_SELECTOR);
    cards.forEach((card) => {
      if (card.closest(".p-centerBannerPc")) return;
      const info = getCardInfo(card);
      if (!info) return;
      const isHidden =
        state.hiddenWorks.includes(info.workId) ||
        (info.circleId && state.hiddenCircles.includes(info.circleId));

      const nextDisplay = isHidden && !state.showHidden ? "none" : "";
      const nextOpacity = !isHidden ? "" : state.showHidden ? "0.35" : "";
      if (card.style.display !== nextDisplay) card.style.display = nextDisplay;
      if (card.style.opacity !== nextOpacity) card.style.opacity = nextOpacity;

      if (!card.querySelector(".dcv-actions")) {
        if (getComputedStyle(card).position === "static") {
          card.style.position = "relative";
        }
        const box = document.createElement("div");
        box.className = "dcv-actions";
        box.style.cssText =
          "position:absolute;top:4px;right:4px;z-index:9999;display:flex;gap:4px;";

        const btnWork = document.createElement("button");
        btnWork.style.cssText =
          "font-size:11px;padding:2px 6px;background:rgba(0,0,0,0.75);color:#fff;border:1px solid #888;border-radius:4px;cursor:pointer;";
        btnWork.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (state.hiddenWorks.includes(info.workId)) {
            state.hiddenWorks = state.hiddenWorks.filter((id) => id !== info.workId);
          } else {
            state.hiddenWorks.push(info.workId);
          }
          saveState(() => {
            updatePanel();
            applyAll();
          });
        });
        box.appendChild(btnWork);
        if (info.circleId) {
          const btnCircle = document.createElement("button");
          btnCircle.style.cssText =
            "font-size:11px;padding:2px 6px;background:rgba(120,0,0,0.8);color:#fff;border:1px solid #c66;border-radius:4px;cursor:pointer;";
          btnCircle.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (state.hiddenCircles.includes(info.circleId)) {
              state.hiddenCircles = state.hiddenCircles.filter((id) => id !== info.circleId);
            } else {
              state.hiddenCircles.push(info.circleId);
            }
            saveState(() => {
              updatePanel();
              applyAll();
            });
          });
          box.appendChild(btnCircle);
        }

        card.appendChild(box);
      }

      const wBtn = card.querySelector(".dcv-actions button:first-child");
      const wLabel = state.hiddenWorks.includes(info.workId) ? "戻す" : "× 隠す";
      if (wBtn && wBtn.textContent !== wLabel) wBtn.textContent = wLabel;

      const cBtn = card.querySelector(".dcv-actions button:nth-child(2)");
      if (cBtn && info.circleId) {
        const cLabel = state.hiddenCircles.includes(info.circleId) ? "サークル解除" : "サークルNG";
        if (cBtn.textContent !== cLabel) cBtn.textContent = cLabel;
      }
    });
  } finally {
    isApplying = false;
  }
}
let panelEl = null;
function updatePanel() {
  if (!panelEl) {
    panelEl = document.createElement("div");
    panelEl.style.cssText =
      "position:fixed;bottom:16px;right:16px;z-index:99999;background:rgba(20,20,25,0.92);color:#fff;padding:8px 12px;border-radius:8px;font-size:12px;display:flex;align-items:center;gap:8px;box-shadow:0 2px 8px rgba(0,0,0,0.35);";
    document.body.appendChild(panelEl);
  }
  panelEl.innerHTML = "";

  const label = document.createElement("span");
  label.textContent = `隠: 作品${state.hiddenWorks.length} / サークル${state.hiddenCircles.length}`;
  panelEl.appendChild(label);

  const toggleBtn = document.createElement("button");
  toggleBtn.textContent = state.showHidden ? "一時表示: ON" : "一時表示: OFF";
  toggleBtn.style.cssText =
    "font-size:11px;padding:3px 8px;border-radius:4px;border:none;cursor:pointer;color:#fff;background:" +
    (state.showHidden ? "#2b7a3d" : "#555") +
    ";";
  toggleBtn.addEventListener("click", () => {
    state.showHidden = !state.showHidden;
    saveState(() => {
      updatePanel();
      applyAll();
    });
  });
  panelEl.appendChild(toggleBtn);
}

let timer = null;
chrome.storage.local.get(["hiddenWorks", "hiddenCircles", "showHidden"], (res) => {
  state.hiddenWorks = res.hiddenWorks || [];
  state.hiddenCircles = res.hiddenCircles || [];
  state.showHidden = !!res.showHidden;
  updatePanel();
  applyAll();

  const observer = new MutationObserver((mutations) => {
    const onlySelf = mutations.every(
      (m) => m.target && m.target.closest && m.target.closest(".dcv-actions")
    );
    if (onlySelf) return;
    clearTimeout(timer);
    timer = setTimeout(applyAll, 250);
  });
  observer.observe(document.body, { childList: true, subtree: true });
});