# Municipales Strasbourg 2026 - Trouvez votre candidat

Application web qui aide à choisir son candidat aux élections municipales de Strasbourg 2026.

Des extraits de programmes sont présentés anonymement. L'utilisateur indique s'il adhère ou non à chaque proposition. À la fin, les résultats révèlent avec quel candidat il a le plus d'affinités.

## Lancer le site

```bash
cd "/Users/mcamargo/Code/Personal projects/Municipales Stasbourg 2026"
python3 -m http.server 8081
```

Ouvrir http://localhost:8081 dans un navigateur.

## Arrêter le site

`Ctrl+C` dans le terminal où le serveur tourne.

## Régénérer les extraits

Si les programmes bruts dans `Programmes/` sont modifiés ou complétés, régénérer les extraits avec :

```bash
./generate-extraits.sh
```

Ce script utilise Claude Code (`claude` CLI) pour transformer chaque programme en bullet points anonymisés. Chaque candidat est traité par un appel indépendant pour éviter les biais.

### Prérequis

- Python 3 (serveur local)
- [Claude Code](https://claude.ai/claude-code) CLI (génération des extraits)

## Structure du projet

```
Programmes/       # Programmes bruts des candidats (source)
Extraits/          # Bullet points anonymisés (généré)
index.html         # Page principale
style.css          # Styles
app.js             # Logique de l'application
generate-extraits.sh  # Script de régénération des extraits
```
