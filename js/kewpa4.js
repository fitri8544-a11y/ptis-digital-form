const kewpa4Sections = [
    ["Maklumat Pendaftaran", [
        ["noSiriPendaftaran", "No. Siri Pendaftaran", "text", true],
        ["kementerianJabatan", "Kementerian / Jabatan", "text", true],
        ["bahagian", "Bahagian"]
    ]],
    ["Bahagian A", [
        ["kodNasional", "Kod Nasional"],
        ["keteranganAset", "Keterangan Aset", "text", true],
        ["kategori", "Kategori"],
        ["subKategori", "Sub Kategori"],
        ["jenisJenamaModel", "Jenis / Jenama / Model"],
        ["buatan", "Buatan"],
        ["harga", "Harga Perolehan Asal (RM)", "number"],
        ["enjin", "Jenis dan No. Enjin"],
        ["tarikhPerolehan", "Tarikh Perolehan", "date"],
        ["tarikhDiterima", "Tarikh Diterima", "date"],
        ["casis", "No. Casis / Siri Pembuat"],
        ["pesanan", "No. Pesanan Rasmi Kerajaan / Kontrak"],
        ["noKenderaan", "No. Pendaftaran (Bagi Kenderaan)"],
        ["jaminan", "Tempoh Jaminan"],
        ["pembekal", "Nama Pembekal"],
        ["alamat", "Alamat Pembekal", "textarea"],
        ["spesifikasi", "Spesifikasi / Catatan", "textarea"],
        ["ketua", "Nama Ketua Jabatan"],
        ["jawatan", "Jawatan"],
        ["tarikhPengesahan", "Tarikh", "date"]
    ]]
];

const kewpa4History = [
    ["penempatan", "Penempatan", [
        ["lokasi", "Lokasi"], ["tarikh", "Tarikh", "date"], ["pegawai", "Nama Pegawai"]
    ]],
    ["pemeriksaan", "Pemeriksaan", [
        ["tarikh", "Tarikh", "date"], ["status", "Status Aset"], ["pemeriksa", "Nama Pemeriksa"]
    ]],
    ["nilaiSemasa", "Usia Guna dan Nilai Semasa", [
        ["tarikh", "Tarikh", "date"], ["usia", "Usia Guna"],
        ["nilai", "Nilai Semasa (RM)", "number"], ["pegawai", "Nama Pegawai"]
    ]],
    ["pindahan", "Pindahan / Pelupusan / Hapus Kira", [
        ["perkara", "Perkara"], ["rujukan", "Rujukan Kelulusan"],
        ["tarikh", "Tarikh Kelulusan", "date"], ["pegawai", "Nama Pegawai"]
    ]]
];

function kewpa4Field([key, title, type = "text", required = false], values) {
    const label = document.createElement("label");
    label.className = "grid gap-2 text-sm font-semibold";
    label.textContent = required ? title + " *" : title;
    const input = document.createElement(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") input.type = type;
    if (type === "number") {
        input.min = "0";
        input.step = "0.01";
    }
    input.name = key;
    input.required = required;
    input.value = values[key] ?? "";
    input.className = "w-full rounded-xl border border-slate-600 bg-slate-900 p-3 text-white";
    label.append(input);
    return label;
}

function initKewpa4Form(record, recordId) {
    const form = document.getElementById("kewpa4Form");
    const data = record || {};
    const fields = document.getElementById("kewpa4Fields");
    for (const [title, definitions] of kewpa4Sections) {
        const section = document.createElement("fieldset");
        section.className = "grid gap-4 rounded-2xl border border-slate-700 p-5 sm:grid-cols-2";
        const legend = document.createElement("legend");
        legend.textContent = title;
        legend.className = "px-2 font-bold";
        section.append(legend, ...definitions.map(field => kewpa4Field(field, data.maklumat || {})));
        fields.append(section);
    }

    const histories = document.getElementById("kewpa4Histories");
    for (const [key, title, definitions] of kewpa4History) {
        const section = document.createElement("section");
        section.className = "space-y-3 rounded-2xl border border-slate-700 p-5";
        const heading = document.createElement("h2");
        heading.className = "font-bold";
        heading.textContent = title;
        const rows = document.createElement("div");
        rows.dataset.history = key;
        rows.className = "space-y-3";
        const add = document.createElement("button");
        add.type = "button";
        add.className = "rounded-lg bg-slate-700 px-4 py-2";
        add.textContent = "Tambah entri";
        add.setAttribute("aria-label", "Tambah entri " + title);

        const addRow = (values = {}, focus = false) => {
            const row = document.createElement("div");
            row.className = "grid gap-3 rounded-xl bg-slate-800 p-3 sm:grid-cols-2";
            row.append(...definitions.map(field => kewpa4Field(field, values)));
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "justify-self-start text-rose-300";
            remove.textContent = "Buang entri";
            remove.addEventListener("click", () => {
                row.remove();
                add.focus();
            });
            row.append(remove);
            rows.append(row);
            if (focus) row.querySelector("input").focus();
        };

        for (const row of data[key] || []) addRow(row);
        add.addEventListener("click", () => addRow({}, true));
        section.append(heading, rows, add);
        histories.append(section);
    }

    const valuesFrom = element => Object.fromEntries(
        Array.from(element.querySelectorAll("input, textarea"), input => [input.name, input.value.trim()])
    );
    const button = document.getElementById("kewpa4Save");
    const status = document.getElementById("kewpa4Status");
    button.textContent = recordId ? "Simpan Perubahan" : "Simpan Borang";
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (button.disabled) return;
        const user = firebase.auth().currentUser;
        const maklumat = valuesFrom(fields);
        if (!user) {
            status.textContent = "Sila log masuk untuk menyimpan borang.";
            return;
        }
        if (kewpa4Sections.some(([, definitions]) =>
            definitions.some(([key, , , required]) => required && !maklumat[key])
        )) {
            status.textContent = "Lengkapkan medan bertanda *.";
            return;
        }

        button.disabled = true;
        status.textContent = "Sedang menyimpan…";
        const payload = {maklumat, updatedAt: firebase.firestore.FieldValue.serverTimestamp()};
        for (const rows of histories.querySelectorAll("[data-history]")) {
            payload[rows.dataset.history] = Array.from(rows.children, valuesFrom)
                .filter(row => Object.values(row).some(Boolean));
        }
        try {
            const collection = db.collection("kewpa4");
            if (recordId) {
                await collection.doc(recordId).update(payload);
            } else {
                await collection.add({
                    ...payload,
                    jenisBorang: "KEW.PA-4",
                    status: "Aktif",
                    createdByUid: user.uid,
                    createdByEmail: user.email || "",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        } catch (error) {
            console.error("Simpan KEW.PA-4", error);
            status.textContent = "Borang gagal disimpan. Semak sambungan dan kebenaran Firestore.";
            button.disabled = false;
            return;
        }
        status.textContent = "Borang berjaya disimpan.";
        await loadPage(recordId && window.currentUserRole === "admin" ? "admin-records" : "records");
    });
}

async function openKewpa4Record(recordId, edit = false) {
    try {
        const snapshot = await db.collection("kewpa4").doc(recordId).get();
        if (!snapshot.exists) throw new Error("Rekod KEW.PA-4 tidak dijumpai.");
        await loadForm(edit ? "kewpa4" : "kewpa4-print", {record: snapshot.data(), recordId});
    } catch (error) {
        console.error("Buka KEW.PA-4", error);
        alert("Rekod KEW.PA-4 gagal dibuka.");
    }
}

function renderKewpa4Print(data) {
    const sheet = document.getElementById("kewpa4Sheet");
    const history = document.getElementById("kewpa4PrintHistory");
    const values = data.maklumat || {};
    const format = (value, type) => {
        if (value == null || value === "") return "";
        if (type === "date") return value.split("-").reverse().join("/");
        if (type === "number") return Number(value).toFixed(2);
        return value;
    };

    for (const cell of sheet.querySelectorAll("[data-value]")) {
        cell.textContent = format(values[cell.dataset.value], cell.dataset.type);
    }
    history.replaceChildren();

    const addTable = (title, widths, fillRows) => {
        const table = document.createElement("table");
        table.createCaption().textContent = title.toUpperCase();
        const columns = document.createElement("colgroup");
        for (const width of widths) {
            const column = document.createElement("col");
            column.style.width = width + "%";
            columns.append(column);
        }
        table.append(columns);
        fillRows(table);
        history.append(table);
    };

    const addRow = (table, values, heading) => {
        const row = table.insertRow();
        values.forEach((value, index) => {
            const scope = heading === "col" ? "col" : index === 0 ? heading : "";
            const cell = document.createElement(scope ? "th" : "td");
            if (scope) cell.scope = scope;
            cell.textContent = value;
            row.append(cell);
        });
    };

    for (const [key, title, fields] of kewpa4History) {
        const rows = data[key] || [];
        if (key === "pindahan") {
            addTable("Pindahan/ Pelupusan/ Hapus Kira", [31.6, 22.5, 20.8, 25.1], table => {
                addRow(table, fields.map(([, label]) => label), "col");
                for (const row of rows.length ? rows : [{}]) {
                    addRow(table, fields.map(([field, , type]) => format(row[field], type)), "");
                }
            });
            continue;
        }

        const widths = key === "nilaiSemasa"
            ? [20, 11.7, 15, 13.3, 13.4, 13.2, 13.4]
            : [20, 11.6, 11.6, 11.6, 11.6, 11.6, 11.6, 10.4];
        const slots = widths.length - 1;
        for (let start = 0; start < Math.max(1, rows.length); start += slots) {
            addTable(title, widths, table => {
                for (const [field, label, type] of fields) {
                    const entries = widths.slice(1).map((_, index) => format(rows[start + index]?.[field], type));
                    addRow(table, [label, ...entries], "row");
                }
            });
        }
    }
}

