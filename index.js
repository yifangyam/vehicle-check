let tokenCache = { token: null, expiresAt: 0 };

const json = (data, status, origin, env) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin || env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  }
});

function normalizePlate(value) {
  return String(value || "").trim().toUpperCase().replace(/[\s-]+/g, "-");
}

function safeError(message, status, origin, env) {
  return json({ success: false, message }, status, origin, env);
}

async function larkToken(env) {
  const now = Date.now();
  if (tokenCache.token && tokenCache.expiresAt > now + 60_000) return tokenCache.token;

  const response = await fetch(`${env.LARK_API_BASE || "https://open.larksuite.com"}/open-apis/auth/v3/tenant_access_token/internal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ app_id: env.LARK_APP_ID, app_secret: env.LARK_APP_SECRET })
  });
  const data = await response.json();
  if (!response.ok || data.code !== 0 || !data.tenant_access_token) {
    console.error("Lark token request failed", response.status, data.code, data.msg);
    throw new Error("Gagal autentikasi ke database.");
  }
  tokenCache = {
    token: data.tenant_access_token,
    expiresAt: now + Math.max(60, Number(data.expire || 7200) - 120) * 1000
  };
  return tokenCache.token;
}

async function findVehicle(plate, env) {
  const token = await larkToken(env);
  const base = env.LARK_API_BASE || "https://open.larksuite.com";
  const url = `${base}/open-apis/bitable/v1/apps/${encodeURIComponent(env.LARK_APP_TOKEN)}/tables/${encodeURIComponent(env.LARK_TABLE_ID)}/records/search?page_size=20`;

  const filter = {
    conjunction: "and",
    conditions: [{
      field_name: env.FIELD_PLATE || "Nomor Polisi",
      operator: "is",
      value: [plate]
    }]
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ filter })
  });
  const data = await response.json();
  if (!response.ok || data.code !== 0) {
    console.error("Lark record search failed", response.status, data.code, data.msg);
    throw new Error("Pencarian ke database gagal.");
  }

  const records = data.data?.items || [];
  return records.filter(record =>
    normalizePlate(record.fields?.[env.FIELD_PLATE || "Nomor Polisi"]) === plate
  );
}

function asText(value) {
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value.map(item => typeof item === "object" ? (item.text ?? item.name ?? "") : String(item)).join(", ");
  }
  if (typeof value === "object") return value.text ?? value.name ?? "";
  return String(value);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "*";

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowedOrigin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (allowedOrigin !== "*" && origin !== allowedOrigin) {
      return safeError("Origin tidak diizinkan.", 403, allowedOrigin, env);
    }

    const url = new URL(request.url);
    if (url.pathname !== "/api/search" || request.method !== "POST") {
      return safeError("Endpoint tidak ditemukan.", 404, allowedOrigin, env);
    }

    // Batas ukuran body sederhana untuk endpoint lookup.
    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 2048) return safeError("Permintaan terlalu besar.", 413, allowedOrigin, env);

    try {
      const body = await request.json();
      const plate = normalizePlate(body.plate);
      if (!/^[A-Z]{1,3}-?[0-9]{1,4}-?[A-Z]{0,3}$/.test(plate)) {
        return safeError("Format nomor polisi tidak valid. Contoh: A-3266-HT.", 422, allowedOrigin, env);
      }

      const matches = await findVehicle(plate, env);
      if (matches.length === 0) return safeError("Kendaraan tidak ditemukan.", 200, allowedOrigin, env);
      if (matches.length > 1) {
        return safeError("Nomor polisi memiliki lebih dari satu record. Hubungi administrator.", 200, allowedOrigin, env);
      }

      const fields = matches[0].fields || {};
      const get = key => asText(fields[env[key] || ""]);
      const result = {
        nomor_polisi: get("FIELD_PLATE"),
        jenis_kendaraan: get("FIELD_VEHICLE_TYPE"),
        kode_aset: get("FIELD_ASSET_CODE"),
        nama_pemegang: get("FIELD_HOLDER"),
        divisi: get("FIELD_DIVISION")
      };

      // Nomor telepon sengaja tidak dipublikasikan secara default.
      // Aktifkan hanya jika organisasi memiliki persetujuan dan dasar pemrosesan yang sah.
      if (env.SHOW_PHONE_PUBLICLY === "true") {
        result.nomor_telepon = get("FIELD_PHONE");
      }

      return json({ success: true, data: result }, 200, allowedOrigin, env);
    } catch (error) {
      console.error("Vehicle lookup error:", error);
      return safeError("Layanan pencarian sedang bermasalah. Coba lagi nanti.", 502, allowedOrigin, env);
    }
  }
};
