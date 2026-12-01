# Passation — fubaritico-ds 0.11.0 (2026-11-26)

> Écrit par la session fubaritico-ds. À supprimer une fois lu.

## Ce qui bouge

`@fubaritico/behaviors`, `react`, `styles`, `tokens` et `variants` passent de **0.10.0 à 0.11.0**
(GitHub Packages, publication prouvée : `+ @fubaritico/react@0.11.0`, etc.).

**Ta plage `^0.10.0` n'accepte PAS la 0.11** (en `0.x`, `^` ne franchit pas la mineure). Dans
`pnpm-workspace.yaml`, le catalogue :

```yaml
'@fubaritico/behaviors': ^0.11.0
'@fubaritico/react': ^0.11.0
'@fubaritico/styles': ^0.11.0
'@fubaritico/tokens': ^0.11.0
```

puis `pnpm install` à la racine. Le Cartographe et le CMS restent ainsi sur une seule version.

## Pourquoi — les deux composants demandés pour l'agent de l'atlas

- **`Textarea`** (`@fubaritico/react/Textarea`) — champ multiligne, même peau que l'`Input` (même
  bordure, focus, sombre, erreur, label et message). `autoResize` + `maxRows` : il grandit avec le
  texte puis défile (CSS `field-sizing: content`, sans JavaScript).
- **`Chat`** (`@fubaritico/react/Chat`) — **sans tête, sans SDK d'IA** : il reçoit `messages` et
  `isStreaming`, émet `onSend` / `onStop` / `onRetry`. Le branchement à l'agent (l'oracle, un flux
  `fetch`) est **ton adaptateur**. Ce qu'il fait déjà :
  - bulles des deux côtés (avec une queue), points de frappe avant le premier mot ;
  - Entrée envoie, Maj+Entrée = retour à la ligne (pas d'envoi pendant une saisie IME) ;
  - le fil suit la réponse tant que le lecteur est en bas, s'arrête s'il remonte lire, reprend en bas ;
  - Envoyer devient Stop pendant la réponse ; une erreur affiche icône + texte + Réessayer ;
  - état vide avec des questions suggérées cliquables ;
  - lecteur d'écran : `role="log"`, la réponse terminée est lue **une fois**, jamais mot à mot ;
  - tous les textes traduisibles (`labels`), en anglais par défaut ;
  - le contenu passe par `renderContent` si tu veux du Markdown — **non fiable** : rends des éléments
    React, ou assainis le HTML.

Forme minimale, pour DESIGN-558 / ATLAS-559 :

```tsx
import { Chat } from '@fubaritico/react/Chat'
import type { ChatMessage } from '@fubaritico/react/Chat'

;<div style={{ blockSize: '30rem' }}>
  {' '}
  {/* le Chat remplit son conteneur */}
  <Chat
    messages={messages} // tu ajoutes la question, puis la réponse
    isStreaming={isStreaming} // true pendant que l'agent écrit
    onSend={(text) => ask(text)}
    onStop={() => abort()} // arrête ton flux, puis isStreaming = false
    onRetry={(id) => retry(id)}
    labels={{
      input: 'Votre question',
      send: 'Envoyer',
      stop: 'Arrêter',
      retry: 'Réessayer',
      speaker: (role) => (role === 'user' ? 'Vous' : 'Historien'),
    }}
  >
    <Chat.Thread />
    <Chat.Empty>
      <p>Posez une question sur un événement historique.</p>
      <Chat.Suggestions>
        <Chat.Suggestion>Qu'est-ce que le traité de Verdun ?</Chat.Suggestion>
      </Chat.Suggestions>
    </Chat.Empty>
    <Chat.Composer placeholder="Demandez à l'historien…" />
  </Chat>
</div>
```

Le contrat complet (props, accessibilité, pièges) : le README livré dans le paquet,
`node_modules/@fubaritico/react/dist/components/Chat/README.md`. La démo vivante (un faux agent qui
streame le traité de Verdun) : Storybook du DS, `Reference/Chat → Playground`.

## À vérifier chez toi

- **Le paquet `atlas` ne dépend aujourd'hui que de `@fubaritico/tokens`.** Pour y mettre le Chat, il
  lui faut `@fubaritico/react` et `@fubaritico/styles` (le skin : `import '@fubaritico/styles'` après
  les tokens), comme le CMS. `@fubaritico/react` déclare `next` et `react-router-dom` en pairs : le
  commentaire en tête de ton `pnpm-workspace.yaml` dit déjà comment tu les gères.
- Le Chat ne garde **pas** la conversation : `onSend` te dit seulement ce que le lecteur a envoyé.
- Des `id` de message uniques et stables (clés React et argument de `onRetry`) ; un doublon est
  signalé à `onWarn`, sans casser l'affichage.

## Rien d'autre à changer

- **Correctif `Input`** : un `aria-describedby` passé à l'`Input` écrasait le lien vers son message
  d'erreur ; les deux sont désormais gardés. J'ai cherché : **aucun `Input` avec `aria-describedby`
  chez toi** — aucun effet visible.
- `--ui-input-border-width` (nouvelle variable, `1px`) : la bordure de l'`Input` ne change pas ;
  aucune surcharge `--ui-input-*` dans tes sources.
- `behaviors`, `tokens`, `variants` : rien qui te concerne (« Version bump only » ou ajouts).
