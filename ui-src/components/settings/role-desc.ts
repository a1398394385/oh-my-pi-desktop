// Purpose blurb keys for the base's built-in chat roles (values are i18n keys).
// Custom roles show a generic blurb; name/tag come from the host payload.
// Whether a role is built-in must come from `ModelRoleEntry.builtin`, never from
// the presence of a key here — the base can add roles before this table catches up.
// scripts/check-model-roles.ts fails when this table and the base's chat role
// list (or the two language packs) drift apart.
export const ROLE_DESC_KEYS: Record<string, string> = {
  default: "settingsPage.model.roleDesc.default",
  smol: "settingsPage.model.roleDesc.smol",
  slow: "settingsPage.model.roleDesc.slow",
  vision: "settingsPage.model.roleDesc.vision",
  plan: "settingsPage.model.roleDesc.plan",
  commit: "settingsPage.model.roleDesc.commit",
  tiny: "settingsPage.model.roleDesc.tiny",
  memory: "settingsPage.model.roleDesc.memory",
  task: "settingsPage.model.roleDesc.task",
  advisor: "settingsPage.model.roleDesc.advisor",
  widget: "settingsPage.model.roleDesc.widget",
};