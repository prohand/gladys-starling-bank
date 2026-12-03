// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`).
//
// `balances`: one tile per account (effective balance), the savings spaces
// with their progress, and a refresh button. Values are computed from the
// latest snapshot: the content lives in the core cache until its TTL, and
// src/sync.js nudges it after every refresh.
//
// Each entry of WIDGETS is keyed by the widget `key` and exposes:
//   - get(gladys, { settings, language, units, sync }): the content;
//   - action(gladys, { actionKey, params, settings, sync }): a tapped button.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { currencySymbol, formatAmount } from './money.js';
import { MESSAGES } from './messages.js';

const logger = createLogger({ name: 'widgets' });

export const BALANCES_WIDGET = 'balances';

export const BALANCES_ACTIONS = { REFRESH: 'refresh' };

// Content budget of the core: 6 tiles, 10 status rows.
const MAX_TILES = 6;
const MAX_STATUS_ITEMS = 10;
const MAX_TILE_LABEL = 24;
const MAX_STATUS_TEXT = 40;

const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const NO_DATA = {
  en: 'No balance yet. Check the configuration of the Starling Bank integration.',
  fr: "Aucun solde pour l'instant. Vérifiez la configuration de l'intégration Starling Bank.",
  de: 'Noch kein Kontostand. Prüfen Sie die Konfiguration der Starling-Bank-Integration.',
  es: 'Aún no hay saldo. Revise la configuración de la integración Starling Bank.',
};

const REFRESH_LABEL = { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' };

function goalValue(goal, language) {
  const saved = formatAmount(goal.saved, goal.currency, language);
  if (!goal.target) {
    return truncate(saved, MAX_STATUS_TEXT);
  }
  const target = formatAmount(goal.target, goal.currency, language);
  const percentage = goal.percentage === null ? '' : ` (${goal.percentage} %)`;
  return truncate(`${saved} / ${target}${percentage}`, MAX_STATUS_TEXT);
}

function goalColor(goal) {
  if (goal.target && goal.saved !== null && goal.saved >= goal.target) {
    return WIDGET_COLORS.SUCCESS;
  }
  return WIDGET_COLORS.INFO;
}

/** The content of the balances widget for a snapshot and a status. */
export function buildBalancesContent(snapshot, status, language = 'en') {
  const components = [];
  // A failed refresh keeps the last balances on screen, flagged as stale.
  if (status?.connected === false && status.message) {
    components.push({ type: 'text', variant: 'body', text: status.message });
  }

  if (!snapshot || snapshot.accounts.length === 0) {
    if (!status?.message) {
      components.push({ type: 'text', variant: 'body', text: NO_DATA });
    }
  } else {
    for (const starlingAccount of snapshot.accounts.slice(0, MAX_TILES)) {
      const tile = {
        type: 'value',
        label: truncate(starlingAccount.name, MAX_TILE_LABEL),
        icon: 'credit-card',
        unit: currencySymbol(starlingAccount.currency),
        value: starlingAccount.balance.effective ?? '—',
      };
      if (typeof tile.value === 'number' && tile.value < 0) {
        tile.color = WIDGET_COLORS.DANGER;
      }
      components.push(tile);
    }
    const goals = snapshot.accounts.flatMap((a) => a.savingsGoals).slice(0, MAX_STATUS_ITEMS);
    if (goals.length > 0) {
      components.push({
        type: 'status',
        items: goals.map((goal) => ({
          label: truncate(goal.name, MAX_STATUS_TEXT),
          icon: 'target',
          value: goalValue(goal, language),
          color: goalColor(goal),
        })),
      });
    }
  }

  components.push({
    type: 'button',
    label: REFRESH_LABEL,
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: BALANCES_ACTIONS.REFRESH },
  });
  return { ttl_seconds: 300, components };
}

export const WIDGETS = {
  [BALANCES_WIDGET]: {
    async get(_gladys, { language, sync }) {
      logger.debug(`onWidgetGet <- ${BALANCES_WIDGET}`);
      return buildBalancesContent(sync.getSnapshot(), sync.getStatus(), language);
    },

    // The core drops the cached content after a successful action: every
    // open dashboard refetches it, no nudge needed.
    async action(_gladys, { actionKey, sync }) {
      logger.info(`onWidgetAction <- ${BALANCES_WIDGET}.${actionKey}`);
      if (actionKey === BALANCES_ACTIONS.REFRESH) {
        await sync.refresh();
        return MESSAGES.REFRESHED;
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Ask the core to re-pull every widget now (fire-and-forget, rate-limited
 * core-side to 1 per 10 s per widget, dropped while disconnected).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
