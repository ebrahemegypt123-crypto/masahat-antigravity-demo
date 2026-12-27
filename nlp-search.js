/**
 * محرك البحث بالجملة الطبيعية باللغة العربية — مساحة العقار
 * مثال: «فيلا في العليا تحت 500 ألف و6 غرف»
 * عند عدم وجود تطابق كامل: يزيل الشروط تدريجيًا ويعرض أقرب البدائل مع ذكر الشروط التي أُزيلت بالضبط.
 * وعند وجود تطابق كامل: لا يعرض أي رسالة إزالة شروط.
 */

function normalizeArabic(text) {
  if (!text) return '';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  let out = String(text).trim().toLowerCase();
  out = out.replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
  out = out.replace(/[أإآ]/g, 'ا');
  out = out.replace(/ى/g, 'ي');
  out = out.replace(/ة/g, 'ه');
  out = out.replace(/[,،]/g, ' ');
  return out;
}

function parsePriceValue(numStr, unitStr) {
  let val = parseFloat(numStr);
  if (Number.isNaN(val)) return null;
  const unit = unitStr || '';
  if (unit.includes('مليون')) {
    val *= 1000000;
  } else if (unit.includes('الف') || unit.includes('الاف') || unit === 'k') {
    val *= 1000;
  } else if (val < 100) {
    // رقم صغير غير متبوع بوحدة مثل "تحت 2" لا يُفسر كسعر إلا إذا ذُكرت الوحدة
    return null;
  }
  return Math.round(val);
}

function parseNaturalQuery(rawQuery, properties) {
  const norm = normalizeArabic(rawQuery);
  const parsed = {
    type: null,
    district: null,
    maxPrice: null,
    minPrice: null,
    rooms: null,
    raw: rawQuery,
  };

  if (!norm) return parsed;

  // 1) نوع العقار
  if (/(فيلا|فله|فلل)/.test(norm)) parsed.type = 'فيلا';
  else if (/(شقه|شقق|استوديو)/.test(norm)) parsed.type = 'شقة';
  else if (/(دوبلكس|دبلكس)/.test(norm)) parsed.type = 'دوبلكس';
  else if (/(تاون هاوس|تاونهاوس|تاون)/.test(norm)) parsed.type = 'تاون هاوس';

  // 2) الحي
  const districts = Array.from(new Set(properties.map((p) => p.district)));
  for (const dist of districts) {
    const normDist = normalizeArabic(dist);
    const bareDist = normDist.replace(/^ال/, '');
    if (norm.includes(normDist) || (bareDist.length >= 3 && norm.includes(bareDist))) {
      parsed.district = dist;
      break;
    }
  }

  // 3) عدد الغرف
  if (/غرفتين/.test(norm)) {
    parsed.rooms = 2;
  } else {
    const roomsMatch = norm.match(/(\d+)\s*(غرف|غرفه|نوم)/);
    if (roomsMatch) {
      parsed.rooms = parseInt(roomsMatch[1], 10);
    }
  }

  // 4) السعر (تحت / اقل من / بحد اقصى / فوق / اكثر من)
  if (/مليونين/.test(norm)) {
    if (/(فوق|اكثر من|من)/.test(norm)) parsed.minPrice = 2000000;
    else parsed.maxPrice = 2000000;
  } else if (/مليون\s*ونص/.test(norm)) {
    if (/(فوق|اكثر من)/.test(norm)) parsed.minPrice = 1500000;
    else parsed.maxPrice = 1500000;
  } else {
    const maxMatch = norm.match(
      /(?:تحت|اقل من|بحد اقصى|لا يتجاوز|ما يزيد عن|حول)\s*(\d+(?:\.\d+)?)\s*(مليون|الف|الاف|k)?/
    );
    if (maxMatch) {
      parsed.maxPrice = parsePriceValue(maxMatch[1], maxMatch[2]);
    }

    const minMatch = norm.match(
      /(?:فوق|اكثر من|من)\s*(\d+(?:\.\d+)?)\s*(مليون|الف|الاف|k)?/
    );
    if (minMatch) {
      parsed.minPrice = parsePriceValue(minMatch[1], minMatch[2]);
    }

    // في حال كتابة "مليون" بدون رقم قبلها
    if (!parsed.maxPrice && !parsed.minPrice && /(?:تحت|اقل من|بحد اقصى)\s*مليون/.test(norm)) {
      parsed.maxPrice = 1000000;
    }

    // في حال كتابة سعر صريح مع وحدة بدون كلمة تحت/فوق
    if (!parsed.maxPrice && !parsed.minPrice) {
      const barePriceMatch = norm.match(/(\d+(?:\.\d+)?)\s*(مليون|الف|الاف|k)/);
      if (barePriceMatch) {
        parsed.maxPrice = parsePriceValue(barePriceMatch[1], barePriceMatch[2]);
      }
    }
  }

  return parsed;
}

function buildConditionsFromParsed(parsed) {
  const conditions = [];
  if (parsed.type) {
    conditions.push({
      key: 'type',
      label: `نوع العقار (${parsed.type})`,
      test: (p) => p.type === parsed.type,
    });
  }
  if (parsed.district) {
    conditions.push({
      key: 'district',
      label: `حي ${parsed.district}`,
      test: (p) => p.district === parsed.district,
    });
  }
  if (parsed.maxPrice !== null) {
    conditions.push({
      key: 'maxPrice',
      label: `السعر تحت ${formatSAR(parsed.maxPrice)}`,
      test: (p) => p.price <= parsed.maxPrice,
    });
  }
  if (parsed.minPrice !== null) {
    conditions.push({
      key: 'minPrice',
      label: `السعر فوق ${formatSAR(parsed.minPrice)}`,
      test: (p) => p.price >= parsed.minPrice,
    });
  }
  if (parsed.rooms !== null) {
    conditions.push({
      key: 'rooms',
      label: `${parsed.rooms} غرف`,
      test: (p) => p.rooms === parsed.rooms,
    });
  }
  return conditions;
}

function searchWithNaturalLanguage(rawQuery, properties) {
  const query = (rawQuery || '').trim();
  if (!query) {
    return {
      results: properties,
      removedConditions: [],
      parsed: null,
      isUnrecognized: false,
    };
  }

  const parsed = parseNaturalQuery(query, properties);
  const conditions = buildConditionsFromParsed(parsed);

  // إذا لم يتعرف على شروط مهيكلة، نبحث نصيًا في العنوان والحي والوصف
  if (conditions.length === 0) {
    const normQ = normalizeArabic(query);
    const textMatches = properties.filter((p) => {
      const hay = normalizeArabic(`${p.title} ${p.type} ${p.district} ${p.summary}`);
      return hay.includes(normQ);
    });
    return {
      results: textMatches,
      removedConditions: [],
      parsed,
      isUnrecognized: textMatches.length === 0,
    };
  }

  // 1) فحص التطابق الكامل
  const exactMatches = properties.filter((p) => conditions.every((c) => c.test(p)));
  if (exactMatches.length > 0) {
    return {
      results: exactMatches,
      removedConditions: [], // لا يوجد شرط اتشال -> لا رسالة
      parsed,
      isUnrecognized: false,
    };
  }

  // 2) لا يوجد تطابق كامل: نجرب إزالة الشروط تدريجيًا (أولوية الإزالة: الغرف، السعر، الحي، النوع)
  const priorityOrder = ['rooms', 'maxPrice', 'minPrice', 'district', 'type'];
  const ordered = [...conditions].sort(
    (a, b) => priorityOrder.indexOf(a.key) - priorityOrder.indexOf(b.key)
  );

  // محاولة إزالة شرط واحد
  for (let i = 0; i < ordered.length; i++) {
    const dropped = ordered[i];
    const kept = ordered.filter((_, idx) => idx !== i);
    const matches = properties.filter((p) => kept.every((c) => c.test(p)));
    if (matches.length > 0) {
      return {
        results: sortAlternatives(matches, parsed),
        removedConditions: [dropped.label],
        parsed,
        isUnrecognized: false,
      };
    }
  }

  // محاولة إزالة شرطين
  for (let i = 0; i < ordered.length; i++) {
    for (let j = i + 1; j < ordered.length; j++) {
      const droppedA = ordered[i];
      const droppedB = ordered[j];
      const kept = ordered.filter((_, idx) => idx !== i && idx !== j);
      const matches = properties.filter((p) => kept.every((c) => c.test(p)));
      if (matches.length > 0) {
        return {
          results: sortAlternatives(matches, parsed),
          removedConditions: [droppedA.label, droppedB.label],
          parsed,
          isUnrecognized: false,
        };
      }
    }
  }

  // محاولة إزالة 3 شروط أو أكثر
  if (ordered.length >= 3) {
    for (let k = 0; k < ordered.length; k++) {
      const kept = [ordered[ordered.length - 1 - k]];
      const dropped = ordered.filter((c) => c !== kept[0]);
      const matches = properties.filter((p) => kept.every((c) => c.test(p)));
      if (matches.length > 0) {
        return {
          results: sortAlternatives(matches, parsed),
          removedConditions: dropped.map((c) => c.label),
          parsed,
          isUnrecognized: false,
        };
      }
    }
  }

  // إذا لم يتبق أي تطابق جزئي، نعرض كل العقارات مرتبة حسب القرب مع ذكر جميع الشروط المزالة
  return {
    results: sortAlternatives(properties, parsed),
    removedConditions: ordered.map((c) => c.label),
    parsed,
    isUnrecognized: false,
  };
}

function sortAlternatives(list, parsed) {
  return [...list].sort((a, b) => {
    let scoreA = 0;
    let scoreB = 0;
    if (parsed.type) {
      if (a.type === parsed.type) scoreA += 3;
      if (b.type === parsed.type) scoreB += 3;
    }
    if (parsed.district) {
      if (a.district === parsed.district) scoreA += 2;
      if (b.district === parsed.district) scoreB += 2;
    }
    if (parsed.rooms !== null) {
      scoreA -= Math.abs(a.rooms - parsed.rooms) * 0.5;
      scoreB -= Math.abs(b.rooms - parsed.rooms) * 0.5;
    }
    if (parsed.maxPrice !== null) {
      scoreA -= Math.abs(a.price - parsed.maxPrice) / 1000000;
      scoreB -= Math.abs(b.price - parsed.maxPrice) / 1000000;
    }
    return scoreB - scoreA;
  });
}

