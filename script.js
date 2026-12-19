
(() => {
  const API_BASE_URL = "https://vehicle-check-api.it-yifang2.workers.dev";

  const form = document.getElementById("search-form");
  const plateInput = document.getElementById("plate");
  const companyInput = document.getElementById("company");
  const button = document.getElementById("search-button");
  const result = document.getElementById("result");

  const buttonLabel = button.querySelector(".button-label");

  let activeSearch = "plate";

  const labels = {
    nomor_polisi: "Nomor Polisi",
    jenis_kendaraan: "Jenis Kendaraan",
    kode_aset: "Kode Aset",
    nama_pemegang: "Nama Pemegang",
    gedung_pt: "Gedung / PT",
    nomor_telepon: "Nomor Telepon"
  };

  // GANTI TAB PENCARIAN
  window.switchSearch = function (type) {
    activeSearch = type;

    const platePanel = document.getElementById("plate-panel");
    const companyPanel = document.getElementById("company-panel");
    const plateTab = document.getElementById("tab-plate");
    const companyTab = document.getElementById("tab-company");

    if (type === "plate") {
      platePanel.hidden = false;
      companyPanel.hidden = true;

      plateTab.classList.add("active");
      companyTab.classList.remove("active");

      plateInput.required = true;
      companyInput.required = false;
    } else {
      platePanel.hidden = true;
      companyPanel.hidden = false;

      plateTab.classList.remove("active");
      companyTab.classList.add("active");

      plateInput.required = false;
      companyInput.required = true;
    }

    result.replaceChildren();
  };

  // PESAN HASIL
  function showMessage(message, type = "err") {
    result.replaceChildren();

    const box = document.createElement("div");
    box.className = `message ${type}`;
    box.textContent = message;

    result.appendChild(box);
  }

  // TAMPILKAN DETAIL KENDARAAN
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

  // TAMPILKAN BANYAK HASIL
  function showVehicles(vehicles, title) {
    const notice = document.createElement("div");
    notice.className = "message ok";
    notice.textContent = title;

    result.appendChild(notice);

    vehicles.forEach((vehicle, index) => {
      const heading = document.createElement("h3");
      heading.textContent = "Data Kendaraan " + (index + 1);

      result.appendChild(heading);
      showVehicle(vehicle);
    });
  }

  // PROSES PENCARIAN
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const isPlateSearch = activeSearch === "plate";

    const searchValue = isPlateSearch
      ? plateInput.value.trim()
      : companyInput.value.trim();

    if (!searchValue) {
      showMessage(
        isPlateSearch
          ? "Silakan masukkan nomor polisi."
          : "Silakan masukkan nama Gedung / PT."
      );
      return;
    }

    const endpoint = isPlateSearch
      ? "/api/search"
      : "/api/search-company";

    const requestBody = isPlateSearch
      ? { plate: searchValue }
      : { company: searchValue };

    button.disabled = true;
    button.classList.add("loading");
    buttonLabel.textContent = "MENCARI...";
    result.replaceChildren();

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        showMessage(
          payload.message ||
          (isPlateSearch
            ? "Data kendaraan tidak ditemukan."
            : "Data Gedung / PT tidak ditemukan.")
        );
        return;
      }

      // HASIL BERUPA BANYAK DATA
      if (Array.isArray(payload.data)) {
        if (payload.data.length === 0) {
          showMessage("Data kendaraan tidak ditemukan.");
          return;
        }

        const title = isPlateSearch
          ? `DITEMUKAN ${payload.data.length} DATA KENDARAAN DENGAN NOMOR POLISI YANG SAMA`
          : `DITEMUKAN ${payload.data.length} DATA KENDARAAN`;

        showVehicles(payload.data, title);
      }

      // HASIL BERUPA SATU DATA
      else if (payload.data) {
        const notice = document.createElement("div");
        notice.className = "message ok";
        notice.textContent = "DATA KENDARAAN DITEMUKAN";

        result.appendChild(notice);
        showVehicle(payload.data);
      } else {
        showMessage("Data kendaraan tidak ditemukan.");
      }

    } catch (error) {
      console.error("Search error:", error);

      showMessage(
        "Tidak dapat menghubungi server. Silakan coba lagi."
      );

    } finally {
      button.disabled = false;
      button.classList.remove("loading");
      buttonLabel.textContent = "CARI KENDARAAN";
    }
  });

  // KONDISI AWAL
  window.switchSearch("plate");
})();
