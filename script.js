(() => {
  const form = document.getElementById("search-form");
  const input = document.getElementById("plate");
  const button = document.getElementById("search-button");
  const result = document.getElementById("result");

  const labels = {
    nomor_polisi: "Nomor Polisi",
    jenis_kendaraan: "Jenis Kendaraan",
    kode_aset: "Kode Aset",
    nama_pemegang: "Nama Pemegang",
    divisi: "Divisi",
    nomor_telepon: "Nomor Telepon"
  };

  function showMessage(message, type = "err") {
    result.replaceChildren();
    const box = document.createElement("div");
    box.className = `message ${type}`;
    box.textContent = message;
    result.appendChild(box);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const apiBase = (window.APP_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
    if (!apiBase || apiBase.includes("GANTI-DENGAN")) {
      showMessage("URL Cloudflare Worker belum diatur di config.js.");
      return;
    }

    button.disabled = true;
    button.classList.add("loading");
    button.querySelector(".button-label").textContent = "MENCARI...";
    result.replaceChildren();

    try {
      const response = await fetch(`${apiBase}/api/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plate: input.value })
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        showMessage(payload.message || "Data kendaraan tidak ditemukan.");
        return;
      }

      const notice = document.createElement("div");
      notice.className = "message ok";
      notice.textContent = "DATA KENDARAAN DITEMUKAN";
      result.appendChild(notice);

      const list = document.createElement("dl");
      list.className = "details";
      Object.entries(payload.data).forEach(([key, value]) => {
        const item = document.createElement("div");
        item.className = "detail";
        const term = document.createElement("dt");
        term.textContent = labels[key] || key;
        const description = document.createElement("dd");
        description.textContent = value || "-";
        item.append(term, description);
        list.appendChild(item);
      });
      result.appendChild(list);
    } catch {
      showMessage("Tidak dapat menghubungi server. Silakan coba lagi.");
    } finally {
      button.disabled = false;
      button.classList.remove("loading");
      button.querySelector(".button-label").textContent = "CARI KENDARAAN";
    }
  });
})();
