//! Point d'entrée Rust de la caisse.
//!
//! Toute la logique métier est en TypeScript (partagée avec le web) ;
//! Rust ne fournit que les capacités natives : SQLite (plugin-sql),
//! impression thermique USB (commande dédiée, Phase 4), fichiers locaux.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'application de caisse");
}
