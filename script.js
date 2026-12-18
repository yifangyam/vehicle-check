
(() => {
  const API_BASE_URL = "https://vehicle-check-api.it-yifang2.workers.dev";

  const form = document.getElementById("search-form");
  const input = document.getElementById("plate");
  const button = document.getElementById("search-button");
  const result = document.getElementById("result");

  const labels = {
    nomor_polisi: "Nomor Polisi",
    jenis_kendaraan: "Jenis Kendaraan",
    kode_aset: "Kode Aset",
    nama_pemegang: "Nama Pemegang",
    gedung_pt: "Gedung / PT",
    nomor_telepon: "Nomor Telepon"
  };

  function showMessage(message, type = "err") {
    result.replaceChildren();
    const box = document.createElement("div");
    box.className = `message ${type}`;
    box.textContent = message;
    result.appendChild(box);
  }

  function showVehicle(vehicle) {
    const list = document.createElement("dl");
    list.className = "details";

    Object.entries(labels).forEach(([key, label]) => {
      const item = document.createElement("div");
      item.className = "detail";

      const term = document.createElement("dt");
      term.textContent = label;

      const description = document.createElement("dd");
      description.textContent = vehicle[key] || "-";

      item.append(term, description);
      list.appendChild(item);
    });

    result.appendChild(list);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const plate = input.value.trim();

    if (!plate) {
      showMessage("Silakan masukkan nomor polisi.");
      return;
    }

    button.disabled = true;
    button.classList.add("loading");
    button.querySelector(".button-label").textContent = "MENCARI...";
    result.replaceChildren();

    try {
      const response = await fetch(`${API_BASE_URL}/api/search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ plate })
      });

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        showMessage(payload.message || "Data kendaraan tidak ditemukan.");
        return;
      }

      const notice = document.createElement("div");
      notice.className = "message ok";

      if (payload.multiple && Array.isArray(payload.data)) {
        notice.textContent =
          "DITEMUKAN " + payload.data.length +
          " DATA KENDARAAN DENGAN NOMOR POLISI YANG SAMA";
        result.appendChild(notice);

        payload.data.forEach((vehicle, index) => {
          const heading = document.createElement("h3");
          heading.textContent = "Data Kendaraan " + (index + 1);
          result.appendChild(heading);
          showVehicle(vehicle);
        });
      } else {
        notice.textContent = "DATA KENDARAAN DITEMUKAN";
        result.appendChild(notice);
        showVehicle(payload.data);
      }

    } catch (error) {
      console.error("Search error:", error);
      showMessage(
        "Tidak dapat menghubungi server. Silakan coba lagi."
      );
    } finally {
      button.disabled = false;
      button.classList.remove("loading");
      button.querySelector(".button-label").textContent = "CARI KENDARAAN";
    }
  });
})();
