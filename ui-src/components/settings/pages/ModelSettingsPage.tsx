// Settings page: model config (id pg-model-settings, placement key pg-model). Schema rows hold
// the model-behavior groups, with the advisor block swapped in from AdvisorSection; the
// catalog/roles model manager lives as a top-level ActivityRail page (ModelPage).
import { useTranslation } from "react-i18next";
import SchemaRows from "../SchemaRows";
import { PAGE_PLACEMENT } from "../placement";
import AdvisorSection from "./AdvisorSection";

const SECTIONS = PAGE_PLACEMENT["pg-model"];
const ADVISOR_AT = SECTIONS.findIndex((s) => s.id === "advisor");
const BEFORE_ADVISOR = SECTIONS.slice(0, ADVISOR_AT);
const ADVISOR_SECTION = SECTIONS.slice(ADVISOR_AT, ADVISOR_AT + 1);
const AFTER_ADVISOR = SECTIONS.slice(ADVISOR_AT + 1);

export default function ModelSettingsPage() {
  const { t } = useTranslation();
  return (
    <div className="set-page" id="pg-model-settings">
      <div className="set-tt">{t("settingsPage.nav.model")}</div>
      <SchemaRows sections={BEFORE_ADVISOR} />
      <AdvisorSection sections={ADVISOR_SECTION} />
      <SchemaRows sections={AFTER_ADVISOR} />
    </div>
  );
}
