// database.js
const { createClient } = require('@libsql/client');

const db = createClient({
    url: "libsql://anader-db-motdepasse.aws-eu-west-1.turso.io",
    authToken: "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTU2ODczMDQsImlkIjoiMDFhMjE3NGMtYjMwMS03MmQwLWIwMDMtMjIzMjdkYzM4YzhjIiwia2lkIjoiZElrbERCWWRXNjJPOEVaZDRJcnNqek1jeUg4eEJyNjdoY0JuYlV3TDZINCIsInJpZCI6ImZjMzE1MDgzLTRhOTctNGM5ZS1hZjMwLWY2ZDYwNzU3YTM5YyJ9.76tERCifoA8kYNrEBcWSjtnH48_5HW9hL2h9dn5na5tp-5iHQ17Hyf3VbD_mMMAUoGMpHoc2W0Mk-0Rb_9dcDw"
});

// Création des tables si elles n'existent pas (au cas où l'import n'aurait pas tout créé)
async function initialiserTables() {
    await db.execute(`CREATE TABLE IF NOT EXISTS fiches_commande (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        zone TEXT,
        type_materiel TEXT,
        date_commande TEXT,
        numero_commande TEXT,
        date_transmission TEXT,
        zone_transmission TEXT,
        date_reception TEXT,
        service_regional TEXT,
        demandeur_nom TEXT,
        demandeur_contact TEXT,
        demandeur_residence TEXT,
        speculation TEXT,
        type_travaux TEXT,
        lieu_prestation TEXT,
        distance TEXT,
        date_depart TEXT,
        date_retour TEXT,
        conducteur_nom TEXT,
        conducteur_contact TEXT,
        tarif_unitaire REAL,
        quantite REAL,
        montant_total REAL,
        mode_paiement TEXT,
        modalite_paiement TEXT,
        signature_demandeur TEXT,
        signature_chef_zone TEXT,
        signature_assistant TEXT,
        signature_chef_mecanisation TEXT,
        statut TEXT DEFAULT 'En attente',
        date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await db.execute(`CREATE TABLE IF NOT EXISTS utilisateurs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nom TEXT,
        matricule TEXT UNIQUE,
        password TEXT,
        role TEXT
    )`);

    // Créer le Super Admin s'il n'existe pas
    const result = await db.execute("SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'Super Admin'");
    if (result.rows[0].count === 0) {
        await db.execute({
            sql: "INSERT INTO utilisateurs (nom, matricule, password, role) VALUES (?, ?, ?, ?)",
            args: ["Créateur", "0000A", "admin1234", "Super Admin"]
        });
        console.log("Compte Super Admin créé : matricule 0000A / mot de passe admin1234");
    }
}

initialiserTables().catch(console.error);

module.exports = db;