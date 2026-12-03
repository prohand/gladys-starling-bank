// -----------------------------------------------------------------------------
// User-facing texts written by the code (connection status, action messages),
// in the four languages of the manifest. The core picks the user's language.
// -----------------------------------------------------------------------------

import { CONNECTION_LOST_REASONS } from './triggers.js';

export const MESSAGES = {
  MISSING_TOKEN: {
    en: 'Enter your Starling personal access token in the configuration.',
    fr: "Saisissez votre jeton d'accès personnel Starling dans la configuration.",
    de: 'Geben Sie Ihr persönliches Starling-Zugriffstoken in der Konfiguration ein.',
    es: 'Introduzca su token de acceso personal de Starling en la configuración.',
  },
  AUTH_FAILED: {
    en: 'Starling refused the access token: check it and its permissions.',
    fr: "Starling a refusé le jeton d'accès : vérifiez-le ainsi que ses autorisations.",
    de: 'Starling hat das Zugriffstoken abgelehnt: Prüfen Sie es und seine Berechtigungen.',
    es: 'Starling ha rechazado el token de acceso: compruébelo y revise sus permisos.',
  },
  UNREACHABLE: {
    en: 'The Starling API cannot be reached, retrying at the next refresh.',
    fr: "L'API Starling est injoignable, nouvel essai au prochain rafraîchissement.",
    de: 'Die Starling-API ist nicht erreichbar, neuer Versuch bei der nächsten Aktualisierung.',
    es: 'No se puede acceder a la API de Starling, se reintentará en la próxima actualización.',
  },
  REFRESHED: {
    en: 'Balances refreshed.',
    fr: 'Soldes actualisés.',
    de: 'Kontostände aktualisiert.',
    es: 'Saldos actualizados.',
  },
};

/** "Connected: 1 account, 2 spaces." in the four languages. */
export function connectedMessage(accountCount, goalCount) {
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return {
    en: `Connected: ${plural(accountCount, 'account', 'accounts')}, ${plural(goalCount, 'savings space', 'savings spaces')}.`,
    fr: `Connecté : ${plural(accountCount, 'compte', 'comptes')}, ${plural(goalCount, "espace d'épargne", "espaces d'épargne")}.`,
    de: `Verbunden: ${plural(accountCount, 'Konto', 'Konten')}, ${plural(goalCount, 'Sparbereich', 'Sparbereiche')}.`,
    es: `Conectado: ${plural(accountCount, 'cuenta', 'cuentas')}, ${plural(goalCount, 'espacio de ahorro', 'espacios de ahorro')}.`,
  };
}

/** Why a refresh failed: the connection_lost reason and the status message. */
export function describeFailure(err) {
  if (err?.isAuthError) {
    return { reason: CONNECTION_LOST_REASONS.AUTH, message: MESSAGES.AUTH_FAILED };
  }
  return { reason: CONNECTION_LOST_REASONS.UNREACHABLE, message: MESSAGES.UNREACHABLE };
}
