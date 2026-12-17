const kewpa7Location = [["bahagian", "Bahagian", "text", true], ["lokasi", "Lokasi", "text", true]];
const kewpa7Officers = [["nama", "Nama"], ["jawatan", "Jawatan"], ["tarikh", "Tarikh", "date"]];
const kewpa7Assets = [
    ["siri", "No. Siri Pendaftaran"], ["keterangan", "Keterangan Aset", "text", true],
    ["kuantiti", "Kuantiti", "number", true]
];

function initKewpa7Form(record = {}, recordId) {
    const form = document.getElementById("kewpa7Form");
    const location = document.getElementById("kewpa7Location");
    const prepared = document.getElementById("kewpa7Prepared");
    const approved = document.getElementById("kewpa7Approved");
    const assets = document.getElementById("kewpa7Assets");
    const add = document.getElementById("kewpa7Add");
    const button = form.querySelector('[type="submit"]');
    const status = form.querySelector('[role="status"]');

    location.append(...kewpa7Location.map(field => kewpa4Field(field, record.maklumat || {})));
    prepared.append(...kewpa7Officers.map(field => kewpa4Field(field, record.penyedia || {})));
    approved.append(...kewpa7Officers.map(field => kewpa4Field(field, record.pengesah || {})));

    function addAsset(values = {kuantiti: 1}, focus = false) {
        const row = document.createElement("div");
        row.className = "grid gap-3 rounded-xl bg-slate-800 p-3 md:grid-cols-3";
        row.append(...kewpa7Assets.map(field => kewpa4Field(field, values)));
        const quantity = row.querySelector('[name="kuantiti"]');
        quantity.min = "1";
        quantity.max = String(Number.MAX_SAFE_INTEGER);
        quantity.step = "1";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "justify-self-start text-rose-300";
        remove.textContent = "Buang aset";
        remove.addEventListener("click", () => { row.remove(); add.focus(); });
        row.append(remove);
        assets.append(row);
        if (focus) row.querySelector("input").focus();
    }

    (record.aset || []).forEach(asset => addAsset(asset));
    add.addEventListener("click", () => addAsset(undefined, true));

    const valuesFrom = element => Object.fromEntries(
        Array.from(element.querySelectorAll("input"), input => [input.name, input.value.trim()])
    );
    button.textContent = recordId ? "Simpan Perubahan" : "Simpan Borang";
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (button.disabled) return;
        const user = firebase.auth().currentUser;
        if (!user) {
            status.textContent = "Sila log masuk untuk menyimpan borang.";
            return;
        }
        const maklumat = valuesFrom(location);
        const aset = Array.from(assets.children, row => {
            const values = valuesFrom(row);
            return {...values, kuantiti: Number(values.kuantiti)};
        });
        if (!maklumat.bahagian || !maklumat.lokasi ||
            aset.some(asset => !asset.keterangan || !Number.isSafeInteger(asset.kuantiti) || asset.kuantiti < 1)) {
            status.textContent = "Isi bahagian, lokasi, keterangan aset dan kuantiti sekurang-kurangnya 1.";
            return;
        }
        const timestamp = firebase.firestore.FieldValue.serverTimestamp;
        const payload = {
            maklumat, aset, penyedia: valuesFrom(prepared), pengesah: valuesFrom(approved),
            updatedAt: timestamp()
        };

        button.disabled = true;
        status.textContent = "Sedang menyimpan…";
        try {
            const collection = db.collection("kewpa7");
            if (recordId) await collection.doc(recordId).update(payload);
            else await collection.add({
                ...payload,
                jenisBorang: "KEW.PA-7",
                status: "Aktif",
                createdByUid: user.uid,
                createdByEmail: user.email || "",
                createdAt: timestamp()
            });
        } catch (error) {
            console.error("Simpan KEW.PA-7", error);
            status.textContent = "Borang gagal disimpan. Semak sambungan dan kebenaran Firestore.";
            button.disabled = false;
            return;
        }

        status.textContent = "Borang berjaya disimpan.";
        if (form.isConnected) await loadPage(recordId && window.currentUserRole === "admin" ? "admin-records" : "records");
    });
}

async function openKewpa7Record(recordId, edit = false) {
    try {
        const snapshot = await db.collection("kewpa7").doc(recordId).get();
        if (!snapshot.exists) throw new Error("Rekod KEW.PA-7 tidak dijumpai.");
        await loadForm(edit ? "kewpa7" : "kewpa7-print", {record: snapshot.data(), recordId});
    } catch (error) {
        console.error("Buka KEW.PA-7", error);
        alert("Rekod KEW.PA-7 gagal dibuka.");
    }
}

const kewpa7PrintRowsPerPage = 13;

function renderKewpa7Print(data) {
    const pages = document.getElementById("kewpa7Pages");
    const template = document.getElementById("kewpa7PaperTemplate");
    const assets = data.aset || [];
    pages.replaceChildren();

    for (let offset = 0; offset < Math.max(assets.length, 1); offset += kewpa7PrintRowsPerPage) {
        const page = template.content.cloneNode(true);
        const table = page.querySelector("[data-print-assets]");
        const officers = page.querySelector("[data-print-officers]");
        for (const cell of page.querySelectorAll("[data-location]")) {
            cell.textContent = data.maklumat?.[cell.dataset.location] || "";
        }

        for (let slot = 0; slot < kewpa7PrintRowsPerPage; slot++) {
            const index = offset + slot;
            const asset = assets[index];
            const row = table.insertRow();
            const cells = asset ? [index + 1, asset.siri, asset.keterangan, asset.kuantiti] : ["", "", "", ""];
            for (const value of cells) row.insertCell().textContent = value ?? "";
        }

        for (const officer of officers.querySelectorAll("[data-officer]")) {
            const values = data[officer.dataset.officer] || {};
            for (const cell of officer.querySelectorAll("[data-field]")) {
                const key = cell.dataset.field;
                const value = values[key] || "";
                cell.textContent = key === "tarikh" ? value.split("-").reverse().join("/") : value;
            }
        }
        pages.append(page);
    }
}
