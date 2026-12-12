// Évite une console supplémentaire sur Windows en mode release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    bar_pos_caisse_lib::run()
}
