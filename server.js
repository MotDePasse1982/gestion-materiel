// server.js
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const db = require('./database');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

app.use(express.static(path.join(__dirname, 'public')));

// ROUTE : Inscription
app.post('/api/register', async (req, res) => {
    const { nom, matricule, password, role } = req.body;
    const regexMatricule = /^[0-9]{4}[A-Za-z]$/;
    if (!regexMatricule.test(matricule)) {
        return res.status(400).json({ error: "Le matricule doit être au format 4 chiffres suivis d'une lettre." });
    }
    const rolesAutorises = ['Chef Section Mécanisation', 'AAC', 'Chef de Zone'];
    if (!rolesAutorises.includes(role)) {
        return res.status(400).json({ error: "Rôle invalide." });
    }
    try {
        const existing = await db.execute({ sql: "SELECT * FROM utilisateurs WHERE matricule = ?", args: [matricule] });
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: "Ce matricule est déjà utilisé." });
        }
        await db.execute({
            sql: "INSERT INTO utilisateurs (nom, matricule, password, role) VALUES (?, ?, ?, ?)",
            args: [nom, matricule, password, role]
        });
        res.status(201).json({ message: "Compte créé avec succès !" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Connexion
app.post('/api/login', async (req, res) => {
    const { matricule, password } = req.body;
    try {
        const result = await db.execute({
            sql: "SELECT * FROM utilisateurs WHERE matricule = ? AND password = ?",
            args: [matricule, password]
        });
        if (result.rows.length === 0) return res.status(401).json({ error: "Matricule ou mot de passe incorrect." });
        const row = result.rows[0];
        res.json({ id: row.id, nom: row.nom, matricule: row.matricule, role: row.role });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Enregistrer une nouvelle fiche
app.post('/api/fiches', async (req, res) => {
    const f = req.body;
    const montantTotal = (f.tarif_unitaire || 0) * (f.quantite || 0);
    const sql = `INSERT INTO fiches_commande (
        zone, type_materiel, date_commande, numero_commande, date_transmission, zone_transmission, date_reception, service_regional,
        demandeur_nom, demandeur_contact, demandeur_residence,
        speculation, type_travaux, lieu_prestation, distance, date_depart, date_retour,
        conducteur_nom, conducteur_contact, tarif_unitaire, quantite, montant_total, mode_paiement, modalite_paiement,
        signature_demandeur, signature_chef_zone, signature_assistant, signature_chef_mecanisation
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const params = [
        f.zone, f.type_materiel, f.date_commande, f.numero_commande, f.date_transmission, f.zone_transmission, f.date_reception, f.service_regional,
        f.demandeur_nom, f.demandeur_contact, f.demandeur_residence,
        f.speculation, f.type_travaux, f.lieu_prestation, f.distance, f.date_depart, f.date_retour,
        f.conducteur_nom, f.conducteur_contact, f.tarif_unitaire, f.quantite, montantTotal, f.mode_paiement, f.modalite_paiement,
        f.signature_demandeur, f.signature_chef_zone, f.signature_assistant, f.signature_chef_mecanisation
    ];
    try {
        const result = await db.execute({ sql, args: params });
        res.status(201).json({ id: Number(result.lastInsertRowid), message: "Fiche créée avec succès !" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Récupérer toutes les fiches
app.get('/api/fiches', async (req, res) => {
    try {
        const result = await db.execute("SELECT * FROM fiches_commande ORDER BY date_creation DESC");
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Récupérer une fiche par ID
app.get('/api/fiches/:id', async (req, res) => {
    try {
        const result = await db.execute({ sql: "SELECT * FROM fiches_commande WHERE id = ?", args: [req.params.id] });
        if (result.rows.length === 0) return res.status(404).json({ error: "Fiche non trouvée." });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Mettre à jour le statut
app.put('/api/fiches/:id/statut', async (req, res) => {
    try {
        await db.execute({ sql: "UPDATE fiches_commande SET statut = ? WHERE id = ?", args: [req.body.statut, req.params.id] });
        res.json({ message: "Statut mis à jour." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Enregistrer une signature
app.put('/api/fiches/:id/signature', async (req, res) => {
    const { champ, signature } = req.body;
    const champsAutorises = ['signature_demandeur', 'signature_assistant', 'signature_chef_zone', 'signature_chef_mecanisation'];
    if (!champsAutorises.includes(champ)) return res.status(400).json({ error: "Champ invalide." });
    try {
        await db.execute({ sql: `UPDATE fiches_commande SET ${champ} = ? WHERE id = ?`, args: [signature, req.params.id] });
        res.json({ message: "Signature enregistrée." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Mettre à jour la date de réception
app.put('/api/fiches/:id/date-reception', async (req, res) => {
    try {
        await db.execute({ sql: "UPDATE fiches_commande SET date_reception = ? WHERE id = ?", args: [req.body.date_reception, req.params.id] });
        res.json({ message: "Date de réception mise à jour." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Prochain numéro de commande
app.get('/api/prochain-numero', async (req, res) => {
    const annee = new Date().getFullYear();
    try {
        const result = await db.execute({ sql: "SELECT COUNT(*) as count FROM fiches_commande WHERE numero_commande LIKE ?", args: [`CMD-${annee}-%`] });
        const prochainNumero = (result.rows[0].count + 1).toString().padStart(4, '0');
        res.json({ numero: `CMD-${annee}-${prochainNumero}` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Statistiques
app.get('/api/statistiques', async (req, res) => {
    try {
        const totalFiches = await db.execute("SELECT COUNT(*) as total FROM fiches_commande");
        const parStatut = await db.execute("SELECT statut, COUNT(*) as count FROM fiches_commande GROUP BY statut");
        const montantTotal = await db.execute("SELECT SUM(montant_total) as total FROM fiches_commande");
        const parMateriel = await db.execute("SELECT type_materiel, COUNT(*) as count FROM fiches_commande GROUP BY type_materiel");
        const parZone = await db.execute("SELECT zone, COUNT(*) as count FROM fiches_commande GROUP BY zone");
        res.json({
            totalFiches: totalFiches.rows[0].total,
            parStatut: parStatut.rows,
            montantTotal: montantTotal.rows[0].total || 0,
            parMateriel: parMateriel.rows,
            parZone: parZone.rows
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Supprimer une fiche
app.delete('/api/fiches/:id', async (req, res) => {
    try {
        await db.execute({ sql: "DELETE FROM fiches_commande WHERE id = ?", args: [req.params.id] });
        res.json({ message: "Fiche supprimée." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROUTE : Modifier une fiche
app.put('/api/fiches/:id', async (req, res) => {
    const f = req.body;
    const montantTotal = (f.tarif_unitaire || 0) * (f.quantite || 0);
    const sql = `UPDATE fiches_commande SET 
        zone = ?, type_materiel = ?, date_commande = ?, numero_commande = ?, date_transmission = ?, zone_transmission = ?, date_reception = ?, service_regional = ?,
        demandeur_nom = ?, demandeur_contact = ?, demandeur_residence = ?,
        speculation = ?, type_travaux = ?, lieu_prestation = ?, distance = ?, date_depart = ?, date_retour = ?,
        conducteur_nom = ?, conducteur_contact = ?, tarif_unitaire = ?, quantite = ?, montant_total = ?, mode_paiement = ?, modalite_paiement = ?
        WHERE id = ?`;
    const params = [
        f.zone, f.type_materiel, f.date_commande, f.numero_commande, f.date_transmission, f.zone_transmission, f.date_reception, f.service_regional,
        f.demandeur_nom, f.demandeur_contact, f.demandeur_residence,
        f.speculation, f.type_travaux, f.lieu_prestation, f.distance, f.date_depart, f.date_retour,
        f.conducteur_nom, f.conducteur_contact, f.tarif_unitaire, f.quantite, montantTotal, f.mode_paiement, f.modalite_paiement,
        req.params.id
    ];
    try {
        await db.execute({ sql, args: params });
        res.json({ message: "Fiche modifiée avec succès." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});