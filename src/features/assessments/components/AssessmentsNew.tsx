// src/features/assessments/components/AssessmentsNew.tsx
"use client";

import AssessmentsTabsController from "./AssessmentsTabsController";
import ClientSelectorForAssessments from "./ClientSelectorForAssessments";
import AssessmentHistoryGrid from "./AssessmentHistoryGrid";
import AssessmentFormPanel from "./AssessmentFormPanel";

/**
 * New tab-based layout for client assessments management.
 * Replaces the old ClientAssessmentsManager component with a cleaner UX.
 */
export default function AssessmentsNew() {
    return (
        <AssessmentsTabsController
            clientsContent={<ClientSelectorForAssessments />}
            assessmentsContent={<AssessmentHistoryGrid />}
            newAssessmentContent={<AssessmentFormPanel />}
        />
    );
}
