exports.handler = async function () {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  const table = process.env.SUPABASE_TABLE || "stockbit_screener_live";

  const stockbitApiUrl = process.env.STOCKBIT_API_URL;
  const stockbitToken = process.env.STOCKBIT_TOKEN;
  const stockbitHeaderName = process.env.STOCKBIT_AUTH_HEADER || "Authorization";
  const stockbitAuthPrefix = process.env.STOCKBIT_AUTH_PREFIX || "Bearer";

  if (!supabaseUrl || !supabaseKey) {
    return json(500, {
      ok: false,
      message: "SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum diisi di Netlify."
    });
  }

  if (!stockbitApiUrl) {
    return json(200, {
      ok: false,
      message: "STOCKBIT_API_URL belum diisi. Masukkan endpoint API Stockbit yang kamu punya secara legal."
    });
  }

  try {
    const stockbitHeaders = {
      Accept: "application/json",
      "User-Agent": "ara-hunter-screener/1.0"
    };

    if (stockbitToken) {
      stockbitHeaders[stockbitHeaderName] = stockbitAuthPrefix
        ? `${stockbitAuthPrefix} ${stockbitToken}`
        : stockbitToken;
    }

    const stockbitResponse = await fetch(stockbitApiUrl, {
      method: "GET",
      headers: stockbitHeaders
    });

    if (!stockbitResponse.ok) {
      const detail = await stockbitResponse.text();
      throw new Error(`Stockbit source error ${stockbitResponse.status}: ${detail.slice(0, 500)}`);
    }

    const raw = await stockbitResponse.json();
    const rows = extractRows(raw);
    const mapped = rows.map(mapStockRow).filter(isValidStockRow);

    if (!mapped.length) {
      return json(200, {
        ok: false,
        message: "Endpoint terbaca, tapi format datanya belum cocok. Mapping perlu disesuaikan.",
        sampleKeys: rows[0] ? Object.keys(rows[0]).slice(0, 40) : []
      });
    }

    const upsertUrl = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/${encodeURIComponent(table)}?on_conflict=symbol`;

    const upsertResponse = await fetch(upsertUrl, {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation"
      },
      body: JSON.stringify(mapped)
    });

    if (!upsertResponse.ok) {
      const detail = await upsertResponse.text();
      throw new Error(`Supabase upsert error ${upsertResponse.status}: ${detail}`);
    }

    const saved = await upsertResponse.json();

    return json(200, {
      ok: true,
      message: "Update data berhasil.",
      received: rows.length,
      upserted: saved.length,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    return json(200, {
      ok: false,
      message: error.message
    });
  }
};

function extractRows(raw) {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.data)) return raw.data;
  if (Array.isArray(raw.data?.items)) return raw.data.items;
  if (Array.isArray(raw.data?.results)) return raw.data.results;
  if (Array.isArray(raw.results)) return raw.results;
  if (Array.isArray(raw.stocks)) return raw.stocks;
  if (Array.isArray(raw.quotes)) return raw.quotes;
  return [];
}

function pick(obj, keys, fallback = 0) {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "") return obj[key];
  }
  return fallback;
}

function toNumber(value) {
  if (value === undefined || value === null || value === "") return 0;
  if (typeof value === "number") return value;
  return Number(String(value).replace(/,/g, ""));
}

function mapStockRow(item) {
  const symbol = pick(item, ["symbol", "code", "ticker", "stock_code", "stockCode"], "");
  const price = toNumber(pick(item, ["price", "last", "last_price", "lastPrice", "close"], 0));
  const previousPrice = toNumber(pick(item, ["previous_price", "prev_price", "prevClose", "prev_close", "previousPrice"], 0));
  const openPrice = toNumber(pick(item, ["open_price", "open", "openPrice"], previousPrice));
  const volume = toNumber(pick(item, ["volume", "vol"], 0));
  const previousVolume = toNumber(pick(item, ["previous_volume", "prev_volume", "previousVolume", "prevVolume"], 0));
  const volumeMa20 = toNumber(pick(item, ["volume_ma20", "volume_ma_20", "avg_volume_20", "volumeMa20", "avgVolume20"], 0));
  const value = toNumber(pick(item, ["value", "turnover", "transaction_value", "trading_value"], price * volume));
  const piotroski = toNumber(pick(item, ["piotroski_f_score", "piotroski", "fscore", "f_score"], 4));

  return {
    symbol: String(symbol).toUpperCase(),
    price,
    previous_price: previousPrice,
    open_price: openPrice,
    volume,
    previous_volume: previousVolume,
    volume_ma20: volumeMa20,
    value,
    piotroski_f_score: piotroski,
    updated_at: new Date().toISOString()
  };
}

function isValidStockRow(row) {
  return row.symbol && row.price > 0;
}

function json(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(payload)
  };
}
