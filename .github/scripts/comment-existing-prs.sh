#!/bin/bash

# Script pour commenter les PR ouvertes sans template
# À exécuter localement avec gh CLI

echo "🔍 Recherche des PR ouvertes..."

# Récupérer toutes les PR ouvertes
prs=$(gh pr list --state open --json number,title,body --limit 100)

echo "$prs" | jq -r '.[] | "\(.number) \(.title)"' | while read -r number title; do
  # Récupérer le corps de la PR
  body=$(gh pr view "$number" --json body --jq '.body')
  
  # Vérifier si le template est présent
  if ! echo "$body" | grep -q "## 📋 Description\|## Description"; then
    echo "📝 Commentaire sur PR #$number: $title"
    
    gh pr comment "$number" --body "## ⚠️ Template PR Recommandé
    
Bonjour ! 👋

Pour faciliter la review et le suivi, merci d'utiliser le template PR disponible dans \`.github/PULL_REQUEST_TEMPLATE.md\`.

Vous pouvez éditer cette PR pour ajouter :
- Description des changements
- Type de changement
- Checklist de vérification
- Tests effectués

Merci ! 🙏"
  fi
done

echo "✅ Terminé !"