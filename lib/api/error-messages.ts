export const descriptions: Record<string, string> = {
  output_generation_disabled: "Report generation is awaiting activation. Your patient record remains available.",
  output_storage_not_configured: "Secure document storage and approved retention need to be configured by your administrator.",
  output_current_role_required: "Your current care-team assignment must include report export access. Review and attestation also require professional attestation access.",
  output_source_changed: "Source records changed after this draft. Prepare a new revision before finalizing.",
  output_integrity_failed: "This report could not be verified. Contact support before using it.",
  output_version_conflict: "This report changed or that action is unavailable. Reload its current state.",
  output_sources_require_correction: "Correct or verify the source limitations listed in this report, then prepare a new draft.",
  output_artifact_changed: "The PDF changed. Download and review the current draft before continuing.",
  output_retention_expired: "This report is no longer available under its retention policy.",
  output_link_expired: "This download has expired or was already used. Request a new download.",
  output_download_unavailable: "The document could not be retrieved. Request a new download and try again.",
  output_daily_limit: "Your facility reached its daily report generation limit.",
  output_template_changed: "Another administrator published this template. Reload before publishing a new revision.",
  output_request_changed: "This request was already submitted with different details. Reload before continuing.",
  output_source_limit_exceeded: "This journey exceeds the current bounded report size. Use the existing paginated records and contact support for an archive export.",
  output_hold_reason_required: "Provide a reason of at least ten characters for this preservation decision.",
  output_retention_in_progress: "Retention erasure has already begun. A preservation hold can no longer be applied.",

  agent_disabled: "The coordination assistant is awaiting platform activation.",
  agent_worker_disabled: "The assistant worker is awaiting activation. Your patient workflows remain available.",
  mcp_service_not_configured: "The private assistant services are awaiting configuration.",
  agent_role_required: "Choose an active responsible team that can manage actions on this journey.",
  agent_policy_unavailable: "Your facility assistant policy is disabled or could not be verified.",
  agent_policy_changed: "Another administrator changed the assistant policy. Reload before saving.",
  agent_vendor_review_required: "Record the approved model name and vendor review reference before permitting model metadata.",
  agent_budget_exhausted: "Your facility's review or reserved budget limit has been reached.",
  agent_evidence_stale: "The journey changed or this snapshot expired. Prepare a fresh review before acting.",
  agent_run_changed: "This review changed or the selected action is unavailable. Reload its current state.",
  agent_delegation_revoked: "Current session, worksite or team access is required for this review.",
  agent_evidence_integrity_failed: "The review evidence could not be verified. Contact support before continuing.",
  agent_proposal_not_allowed: "This task proposal is not permitted by your facility policy.",
  agent_result_changed: "The reviewed result changed. Reload it before recording a decision.",
  agent_idempotency_conflict: "This request was already used with different details. Reload before continuing.",
  orchestration_disabled: "Journey workflows are awaiting platform activation.",
  workflow_current_duty_required: "A current rota duty in the responsible review team is required. Ask your facility manager to review coverage.",
  workflow_state_conflict: "This review changed or the selected step is unavailable. Reload its current state.",
  workflow_source_changed: "The laboratory source changed. This review must be checked against the corrected source record.",
  workflow_idempotency_conflict: "This command was already submitted with different details. Reload the review before continuing.",
  workflow_evidence_integrity_failed: "The workflow history could not be verified. Contact support before continuing.",
  workflow_policy_version_conflict: "Another administrator changed the routing policy. Reload it before saving.",
  workflow_review_team_required: "Choose an active care team that can manage actions.",
  workflow_retry_state_conflict: "This timer changed or is not blocked. Reload its current state.",
  integration_source_code_exists: "This facility already has a source with that code.",
  integration_source_version_conflict: "The source configuration changed. Reload before saving.",
  integration_patient_encounter_mismatch: "The internal journey does not belong to the selected patient. Verify both identifiers.",
  integration_mapping_immutable: "This source pair already maps to another journey. Escalate the identity correction for review.",
  integration_event_not_releasable: "This source event cannot be released. Verify its current revision and quarantine reason.",
  integration_source_disabled: "The integration source is disabled. Contact your facility administrator.",
  use_consultation_lifecycle: "Manage this request through its linked consultation.",
  consultations_disabled: "Structured consultations are awaiting platform activation.",
  consultation_clinician_order_required: "An authorized clinician with a current task-capable care-team role must create this consultation order.",
  consultation_target_must_have_ledger_access: "Choose an active task-capable care team linked to this patient record.",
  consultation_requester_required: "Only the requesting clinician can edit, submit or cancel this request.",
  consultation_receiving_team_required: "Your current care-team role is not the receiving service for this consultation.",
  consultation_current_duty_required: "An eligible current rota duty is required to receive this consultation. Ask your facility manager to review coverage.",
  consultation_claimed_by_colleague: "A colleague has claimed this consultation. Review coverage before reassigning it.",
  consultation_version_or_state_conflict: "This consultation changed or the selected step is unavailable. Reload it and review its current state.",
  consultation_idempotency_conflict: "This request was already used with different details. Reload the consultation before continuing.",
  consultation_eta_must_be_future: "Set a future review ETA within the next seven days.",
  consultation_recipient_not_on_current_duty: "Choose an eligible staff member from current rota coverage.",
  consultation_actions_must_be_completed: "Complete the linked actions first, or record that no action is required when none are linked.",
  consultation_evidence_integrity_failed: "The consultation history could not be verified. Contact support before continuing.",
  notification_preferences_changed: "Your notification choices changed in another session. Reload them before saving.",
  verified_phone_required: "Verify your profile phone before enabling SMS notifications.",
  sms_consent_required: "Confirm that you agree to receive operational SMS for this facility.",
  rota_import_disabled: "Rota import is awaiting server activation.",
  rota_publishing_disabled: "Rota publication is awaiting server activation.",
  current_eligible_care_team_required: "Choose an available staff member with current access to the selected care-team role.",
  responsible_assignment_interval_conflict: "This care team already has a responsible staff member during that interval.",
  sms_verification_unavailable: "SMS verification is not configured yet. Your account and email remain available.",
  phone_verification_invalid_or_expired: "This code is incorrect, expired, or has not been sent yet. Check the SMS and try again, or request a new code.",
  phone_country_not_allowed: "This phone's country code is not supported by your messaging configuration.",
  phone_version_conflict: "Your phone contact changed in another session. Reload your profile before continuing.",
  rota_draft_version_conflict: "This rota changed or was archived. Reload it before saving.",
  rota_head_version_conflict: "Another rota was published. Review the current version before publishing.",
  rota_import_preview_changed: "The file or rota changed after preview. Preview it again before importing.",
  rota_active_facility_members_required: "Choose active staff from this facility, including specialty members.",
  rota_active_care_team_required: "Choose active care-team roles and departments.",
  rota_role_department_or_profession_mismatch: "A duty's staff member, department and care-team role do not match.",
  rota_profession_qualification_required: "A staff member does not have the profession required by this care-team role.",
  rota_saved_definition_invalid: "This saved rota has invalid codes, dates or assignments. Review Schedule setup and its duties before publishing.",
  rota_revision_integrity_failed: "The published schedule could not be verified. Contact support before using it.",
  rota_duty_required: "Add duty intervals before publishing this rota.",
  import_headers_invalid: "The file headers must match the rota CSV template exactly.",
  import_size_invalid: "Choose a CSV or XLSX file no larger than 2 MB.",
  spreadsheet_formulas_forbidden: "Remove spreadsheet formulas before importing. Only explicit values are accepted.",
  xlsx_single_sheet_required: "Use an XLSX workbook with one worksheet.",
  notification_policy_version_conflict: "This notification policy changed. Reload it before saving.",
  handover_expired_or_encounter_closed: "This handover expired or the patient journey is closed.",
  handover_incoming_team_required: "Only the designated incoming staff member with current care-team access can acknowledge this handover.",
  section_claimed_by_another_employee:
    "A colleague is handling this section. Open the team queue to review or take over with a handover reason.",
  start_shift_before_claiming:
    "Start your shift in Team work queue before claiming a patient section.",
  shift_version_conflict:
    "Your shift changed in another session. Refresh the queue and try again.",
  work_item_version_conflict:
    "This section was updated by a colleague. Refresh the queue before choosing another action.",
  posted_or_attested_section_required:
    "Record the section first. If it requires attestation, the author must attest the latest note before completing the section.",
  reopen_completed_section_first:
    "Reopen this completed section in the work queue before claiming it again.",
  only_completed_sections_can_reopen:
    "This section is already open. Refresh the queue to see its current status.",
  claim_owner_required: "Claim this section before marking it complete.",
  claim_owner_or_care_manager_required:
    "Only the staff member handling this section or a care manager may release it.",
  active_care_team_assignment_required:
    "Ask your facility administrator to enroll you in a shared care-team role or give you a current individual assignment. Linking a role to a form does not enroll staff in that role.",
  care_team_assignment_expired:
    "Your individual care-team assignment has expired. Ask your facility administrator to renew its dates or use a shared profession role for ongoing team access.",
  care_team_assignment_not_started:
    "Your individual care-team assignment has not started yet. Ask your facility administrator to review its start date or shared role membership.",
  staff_unavailable_for_shift:
    "Your staff status is unavailable. Ask your facility administrator to review your availability before starting a shift.",
  attachment_content_not_accepted:
    "This file could not be accepted. Use a valid PNG, JPEG or non-interactive PDF up to 2 MB. PDFs with scripts, links, forms or embedded files are rejected.",
  attachment_not_in_pinned_field:
    "Link a file uploaded for this field in the same patient journey.",
  attachment_not_found:
    "This clinical file is unavailable in the selected journey.",
  attachment_integrity_failed:
    "This file failed its integrity check. Contact your facility administrator.",
  encounter_attachment_limit_reached:
    "This journey has reached its attachment allowance. Ask your facility administrator to review document retention.",
  document_fields_missing_from_layout:
    "The page layout is missing fields. Open the page designer and rebuild from the current fields, then apply the layout and save.",
  document_field_not_in_definition:
    "A page field is not linked to a section. Keep linked field names unchanged; name decorative elements with display_ at the beginning.",
  document_field_names_invalid:
    "Page field names must be unique. Keep the generated names for linked fields.",
  document_field_type_mismatch:
    "A linked page field has the wrong type. Rebuild the page layout from the current sections and fields.",
  document_table_columns_mismatch:
    "Table headings have changed. Rebuild the page layout from the current table columns.",
  document_geometry_invalid:
    "Move each page element fully inside its A4 page before saving.",
  document_schema_not_supported:
    "Use supported text, table, image, line, rectangle or ellipse elements in the page designer.",
  document_content_invalid:
    "Use plain text and local PNG or JPEG diagrams. Formulas, scripts and remote content are not supported in document layouts.",
  document_layout_limit_exceeded:
    "Reduce the page layout to at most 30 pages and 1,200 elements (150 per page).",
  document_font_not_supported:
    "Choose Inter for document text and table fonts.",

  patient_ip_number_exists:
    "This IP number is already assigned or retained as a previous number. Search for the existing patient before registering or correcting a profile.",
  reception_workspace_required:
    "This workspace is for reception staff. Use Patient journeys for your clinical team’s work.",
  patient_profile_not_found:
    "This patient profile is unavailable in the selected facility. Return to the directory and search again.",
  possible_patient_duplicate_review_required:
    "An existing patient may match these details. Review possible matches before creating another record.",
  patient_profile_version_conflict:
    "The patient profile changed. Reload the profile, review the latest details and try again.",
  reception_request_reused:
    "This submission was already used for different details. Reload the saved record before starting a new action.",
  patient_number_capacity_reached:
    "New patient numbers are temporarily unavailable. Contact CCU360 support; existing patients and their records remain available.",
  arrival_not_found:
    "This arrival is unavailable in the selected facility. Return to the patient’s history and reload.",
  arrival_cannot_be_in_future:
    "The arrival time cannot be in the future. Check the date, time and device timezone.",
  cancelled_arrival_cannot_start_journey:
    "This arrival was cancelled. Record a new arrival before starting another form.",
  form_already_started_for_arrival:
    "This version of the form already exists for this arrival. Open it from the patient’s history.",
  arrival_already_cancelled:
    "This arrival has already been cancelled. Reload its history.",
  arrival_with_journey_requires_clinical_review:
    "A journey has already started. Ask the clinical team to review or close it; reception cannot cancel its clinical record.",

  patient_registration_permission_required:
    "Your team cannot register patients. Reception or a team with Register patients can create the patient record.",
  journey_initialization_permission_required:
    "An active intake role on this published form is required. Your administrator can apply the role to your profession or assign it to you individually.",
  template_intake_role_required:
    "This form has a different intake team. Select a form your team can start, or ask your administrator to review its intake teams.",
  template_requires_intake_team_and_sections:
    "Link a team, enable Can start journey for an intake team, and add at least one section before publishing.",
  intake_teams_must_be_linked:
    "Link each intake team to the form before allowing it to start journeys.",
  intake_team_requires_registration_or_admission:
    "An intake team needs Register patients for reception, or Open journeys for clinical intake.",
  active_template_team_required:
    "A linked team or its department is inactive. Restore it or remove it from this draft before publishing.",
  section_writers_must_be_linked_teams:
    "Link each section writer to its section before saving.",
  profession_required:
    "Choose a protected identity category or a facility profession for this team.",
  responsibility_required: "Choose at least one responsibility for this team.",
  profession_requires_a_protected_identity_category:
    "Choose the protected identity category for this profession. Set actions on responsibilities and teams.",
  responsibility_requires_platform_actions:
    "Choose at least one system action for this responsibility.",
  active_profession_required: "Choose an active facility profession.",
  active_responsibility_required: "Choose an active facility responsibility.",
  profession_must_match_employee_identity_category:
    "Choose a profession matching the staff member’s identity category. Change the staff member’s identity role first if their job has changed.",
  audit_roles_are_read_only:
    "Audit teams may read and export covered records. Choose a clinical or reception category for writing responsibilities.",
  staff_unavailable:
    "Your availability or profession is inactive. Ask your facility administrator to review Staff availability and your profession designation.",
  only_another_authors_current_draft_can_be_taken_over:
    "Only another staff member’s current unsigned draft can be taken over. Refresh the patient record to review its latest version.",
  worksite_location_required:
    "Verify your location at the facility to continue.",
  outside_facility_geofence:
    "Your location is outside the facility boundary. Move inside and try again.",
  more_accurate_location_required:
    "A more accurate location is needed. Enable precise location and try again.",
  fresh_location_required:
    "That location reading is too old. Please check again.",
  location_challenge_invalid_or_expired:
    "The location check expired. Please try again.",
  worksite_configuration_changed:
    "Your facility’s access settings changed. Reload them and try again.",
  cannot_remove_last_enabled_geofence:
    "Add another active site or disable enforcement before deactivating this site.",
  specific_public_facility_network_required:
    "Enter a specific public WAN range, such as your facility’s public IP followed by /32.",
  invalid_network_forwarding_proof:
    "The connection could not be verified. Contact your administrator.",
  active_authorized_participants_required:
    "Choose active colleagues who are authorized for this discussion.",
  conversation_not_found: "This conversation is no longer available to you.",
  message_revision_changed:
    "The message changed. Review its latest version before trying again.",
  message_edit_not_permitted:
    "You can only edit your own messages within the editing window.",
  last_conversation_owner_required:
    "Promote another active owner before removing the last owner.",
  active_conversation_owner_exists:
    "This group still has an active owner. Ask them to manage the group.",
  websocket_origin_not_allowed:
    "Realtime messaging is unavailable on this web address. Use your approved facility portal.",
  invalid_credentials:
    "The email or password is incorrect, or this account is unavailable.",
  invalid_mfa_code:
    "That code could not be verified. Use a fresh authenticator code or an unused recovery code.",
  invalid_or_expired_token:
    "This link is invalid or has expired. Request a new invitation or recovery email.",
  password_too_common:
    "Choose a less common password with at least 12 characters.",
  password_contains_email_name:
    "Choose a password that does not contain your email name.",
  password_recently_used: "Choose a password you have not used recently.",
  password_must_be_12_to_128_characters:
    "Use a password between 12 and 128 characters.",
  invalid_current_password: "Your current password is incorrect.",
  provider_code_exists: "That facility code is already in use.",
  membership_exists: "This person already belongs to the facility.",
  use_a_separate_ahs_administrator_account:
    "Use a separate email for an AHS administrator account.",
  ahs_account_cannot_be_a_clinical_member:
    "AHS administrators need a separate account for clinical work.",
  cannot_remove_last_provider_administrator:
    "Add another active facility administrator before removing the last one.",
  cannot_disable_last_provider_administrator:
    "This person is the facility’s last active administrator.",
  cannot_disable_last_ahs_administrator:
    "The platform must retain an active AHS administrator.",
  cannot_change_own_account_status:
    "Ask another AHS administrator to change your account status.",
  invitation_must_be_accepted:
    "This invitation must be accepted before access can be changed.",
  current_admitting_or_reading_team_role_required:
    "Your facility administrator can apply an active care-team role to your profession or assign it to you individually.",
  current_team_role_required:
    "Your facility administrator can apply an active care-team role to your profession or assign it to you individually.",
  mfa_enrollment_expired: "MFA setup expired. Sign in again to restart.",
  ledger_version_conflict:
    "Another team member updated this journey. Refresh it and review the latest information before saving again.",
  encounter_version_conflict:
    "The journey changed. Review the latest information and try again.",
  field_value_type_or_option_invalid:
    "Check the field values and selected options.",
  required_field_or_explicit_unavailable_reason_missing:
    "Complete required fields or record why the information is unavailable.",
  section_responsibility_required: "This section belongs to another care team.",
  service_unavailable:
    "The service is temporarily unavailable. Please try again.",
  same_origin_required: "Reload this page before continuing.",
};

Object.assign(descriptions, {
  template_not_ready_for_publication:
    "This form needs changes before it can be published. Open the draft and review the listed stages and sections.",
  invalid_request:
    "Some information needs attention. Review this form and try again.",
  invalid_or_ambiguous_json:
    "This form could not be read. Reload the page, then enter your changes again.",
  department_code_exists:
    "A department already uses this ID. Randomize a new ID and try again.",
  team_role_code_exists:
    "A care-team role already uses this code. Choose another code or edit the existing role.",
  configuration_version_conflict:
    "Another administrator changed these settings. Reload the latest version and review it before saving your changes again.",
  authorization_changed_retry_request:
    "Your access changed while this request was being processed. Refresh your workspace before continuing.",
  department_inactive:
    "This department is archived. Restore it or choose an active department.",
  overlapping_assignment_for_same_employee_and_role:
    "This staff member already has an active assignment to this role during those dates. Edit that assignment or choose a non-overlapping period.",
  assignment_end_must_follow_start:
    "The assignment must end after its start time. Check both dates and times.",
  assignment_requires_active_compatible_member_and_role:
    "Choose an active staff member and role with compatible professions. Suspended staff and archived roles cannot receive assignments.",
  clinical_capabilities_require_a_clinical_profession:
    "Clinical documentation and signing responsibilities can only be assigned to doctors, nurses or allied health staff. Separate reception and audit duties into their own roles.",
  clinical_read_capabilities_require_clinical_or_audit_profession:
    "Patient-record access is available to clinical staff and clinical auditors. Remove reception staff from this role or remove its clinical reading permissions.",
  each_stage_requires_an_enabled_section:
    "Every journey stage needs at least one enabled section. Enable a section in each stage before publishing.",
  enabled_section_requires_a_responsible_team_role:
    "Assign at least one responsible care-team role to every enabled section before publishing.",
  enabled_section_requires_a_role_that_can_write_and_attest:
    "Each enabled section needs an authorized writing team. If attestation is enabled, every writing team also needs Attest notes.",
  section_role_profession_mismatch_or_inactive:
    "An assigned team is archived, belongs to an archived department or has incompatible professions. Remove its mapping and choose an active compatible team.",
  active_brand_required:
    "This branding version is archived. Choose active branding or restore the version before saving or publishing.",
  active_template_required:
    "This form version is archived or retired. Restore it before publishing.",
  active_template_and_brand_required:
    "The form or its branding is archived. Restore both, or select active branding before validating the form.",
  only_active_drafts_can_be_edited:
    "Only active drafts can be edited. Clone a published version, or restore an archived draft first.",
  template_already_published:
    "This form has already been published. Clone it to make changes in a new draft.",
  published_template_required:
    "Choose an active published form. Draft, archived and retired forms cannot be used to open new journeys.",
  canonical_journey_stages_must_be_preserved:
    "Keep all nine standard journey stages in their original order.",
  canonical_fields_must_be_preserved:
    "Standard clinical fields must retain their original keys and types. Add a custom field for additional information.",
  canonical_required_fields_must_be_preserved:
    "Standard required fields cannot be made optional.",
  canonical_professional_ownership_must_be_preserved:
    "Standard professional sections must keep their original professions. Add a custom section for another professional team.",
  section_keys_must_be_unique:
    "Two sections use the same identifier. Give each section a distinct key.",
  field_keys_must_be_unique:
    "Two fields in a section use the same identifier. Give each field a distinct key.",
  template_field_limit_exceeded:
    "This form exceeds the 500-field limit. Remove unused custom fields before saving.",
  profession_required:
    "Choose at least one eligible profession for every enabled section.",
  select_an_explicit_acting_role:
    "Choose the care-team role you are acting in before submitting this entry.",
  acting_role_is_not_authorized_for_this_operation:
    "The selected acting role cannot perform this action. Choose an authorized care-team role.",
  acting_role_must_match_receiving_team_role:
    "Choose the same acting role as the receiving team for this handover.",
  section_owned_by_another_profession_or_team:
    "This section belongs to another professional team. Choose a section assigned to your current care-team role.",
  creator_must_have_an_admitting_care_team_role:
    "Include your current admitting care-team role when opening the journey.",
  active_care_role_with_read_permission_required:
    "Choose active care-team roles with patient-record reading permissions.",
  active_care_team_task_role_required:
    "Choose an active care-team role that can manage actions.",
  active_task_capable_care_team_role_required:
    "The selected team cannot receive this action. Choose an active team with action-management permission.",
  encounter_closed:
    "This journey is closed. Its records remain available, but new documentation and changes cannot be added.",
  entry_revision_conflict:
    "A newer version of this entry exists. Refresh the journey and work from the latest revision.",
  only_the_author_can_attest_their_current_draft:
    "Only the original author can attest the latest draft of their note. Refresh the journey to review its current version.",
  attestation_reauthentication_failed:
    "Your password could not be confirmed. Re-enter your current sign-in password to attest this record.",
  cannot_edit_another_authors_draft_or_correct_without_permission:
    "You cannot amend this draft. Ask its author to update it, or use an authorized correction workflow.",
  correction_must_preserve_section_and_record_kind:
    "An amendment must stay in the original section and keep the same documentation type.",
  correction_reason_required:
    "Enter a reason for the amendment so the original record and its correction remain traceable.",
  field_not_in_pinned_section_definition:
    "A submitted field is not part of this journey’s approved form. Refresh the journey before documenting again.",
  date_of_birth_cannot_be_in_future:
    "Date of birth cannot be in the future. Check the selected date.",
  invalid_observation_reference:
    "Choose a valid shared observation from this journey.",
  observation_belongs_to_another_encounter:
    "This observation belongs to a different journey. Choose an observation recorded in the current encounter.",
  observation_already_superseded:
    "This observation already has a newer revision. Refresh the observations and amend the latest one.",
  observation_correction_scope_mismatch:
    "Correct an observation within its original encounter and measurement type.",
  observation_requires_a_bounded_scalar_value:
    "Enter a single measurement, yes/no value or short text for this observation.",
  entry_values_maximum_32_kib:
    "This entry is too large. Shorten the documentation or split it into separate attributed entries.",
  attested_handover_entry_required:
    "Choose an attested handover note before acknowledging receipt.",
  handover_entry_has_newer_attested_revision:
    "This handover has a newer attested revision. Refresh the journey and acknowledge the latest one.",
  outgoing_author_cannot_acknowledge_own_handover:
    "The receiving professional must acknowledge this handover using their own account.",
  task_belongs_to_another_team:
    "This action belongs to another care team. Ask the responsible team or an authorized coordinator to update it.",
  task_owner_must_be_a_care_team_role:
    "Assign this action to a care-team role included in the patient’s journey.",
  task_source_must_belong_to_encounter:
    "Link this action to documentation from the same patient journey.",
  invalid_task_transition:
    "This status change is not allowed from the action’s current state. Refresh the action and choose an available next status.",
  terminal_task_cannot_be_reassigned:
    "Completed, cancelled and unable-to-complete actions cannot be reassigned. Create a new action if further work is needed.",
  case_export_permission_required:
    "Your current care-team role does not allow patient record exports. Ask your facility administrator for the appropriate responsibility.",
  care_management_permission_required:
    "Your current care-team role does not allow changes to patient care coverage.",
  encounter_closure_permission_required:
    "Your current care-team role does not allow closing journeys.",
  observation_permission_required:
    "Your current care-team role does not allow recording observations.",
  observation_correction_permission_required:
    "Your current care-team role does not allow correcting observations.",
  observation_verification_permission_required:
    "Your current care-team role does not allow verifying observations.",
  task_permission_required:
    "Your current care-team role does not allow creating or updating actions.",
  task_reassignment_permission_required:
    "Your current care-team role does not allow reassigning actions.",
  receiving_team_attestation_permission_required:
    "Choose a receiving care-team role authorized to attest handovers.",
  select_provider_first: "Choose a facility workspace before continuing.",
  provider_administrator_required:
    "A facility administrator must perform this action.",
  provider_administrator_mfa_required:
    "Sign in as a facility administrator and complete two-step verification to manage these settings.",
  ahs_administrator_mfa_required:
    "Sign in as an AHS administrator and complete two-step verification to continue.",
  administrators_must_keep_mfa_enabled:
    "Administrator accounts must keep two-step verification enabled.",
  mfa_sign_in_required: "Complete two-step verification before continuing.",
  mfa_already_enrolled:
    "Two-step verification is already enabled. Refresh your security settings.",
  current_password_required:
    "Enter your current password to continue with this security change.",
  only_pending_invitations_can_be_revoked:
    "Only pending invitations can be revoked. Manage the person’s facility access if they have already accepted.",
  only_pending_ahs_invitations_can_be_revoked:
    "Only pending administrator invitations can be revoked. Manage an active administrator from their account record.",
  provider_suspended:
    "This facility is suspended. Contact AHS to restore access.",
  active_provider_membership_required:
    "Your access to this facility is no longer active. Contact your facility administrator.",
  group_conversation_required:
    "This action is available for group discussions only.",
  conversation_owner_required: "Only a group owner can manage this discussion.",
  conversation_participant_limit:
    "This discussion has reached its participant limit. Remove inactive members before adding another colleague.",
  conversation_participants_invalid:
    "Choose valid, distinct participants from your current facility.",
  participant_not_found:
    "This colleague is no longer a participant. Refresh the discussion.",
  message_not_found:
    "This message is unavailable or is no longer visible to you.",
  message_already_redacted:
    "This message has already been redacted. Refresh the discussion.",
  message_redaction_not_permitted:
    "Only an authorized message author or group owner can redact this message.",
  invalid_communication_cursor:
    "The discussion history changed. Reload it to continue from the latest available messages.",
  visible_message_sequence_required:
    "Choose a message visible in your current discussion before marking it as read.",
  communication_connection_limit:
    "Too many messaging connections are open. Close unused CCU360 tabs and reconnect.",
  communication_connection_expired:
    "The messaging connection expired. Reconnect to receive new updates.",
  communication_session_changed:
    "Your messaging access changed. Refresh your workspace to reconnect.",
  communication_session_expired:
    "Your messaging session expired. Sign in again to reconnect.",
  communication_ticket_invalid:
    "The messaging connection could not be authorized. Refresh the workspace to reconnect.",
  worksite_site_limit_reached:
    "This facility has reached its site limit. Edit or deactivate an existing site before adding another.",
  trusted_network_limit_reached:
    "This facility has reached its trusted-connection limit. Edit or deactivate an existing connection.",
  valid_network_cidr_required:
    "Enter your facility’s public WAN IP followed by /32, or a valid public CIDR range.",
  active_geofence_required:
    "Add and activate a facility site before enabling staff location enforcement.",
  employee_location_check_not_required:
    "Your account does not need a staff location check. Return to your workspace.",
  idempotency_key_conflict:
    "A different change already used this request reference. Refresh the record before starting a new action.",
  request_body_too_large:
    "This submission is too large. Reduce the attachment size or shorten the form content.",
  body_too_large:
    "This submission is too large. Reduce the attachment size or shorten the form content.",
  logo_maximum_2_mib: "Choose a PNG, JPEG or WebP logo no larger than 2 MiB.",
  invalid_logo:
    "This image could not be used as a logo. Choose a valid PNG, JPEG or WebP image.",
  snapshot_requires_archive_export_use_paginated_records:
    "This journey is too large for a standard export. Use its paginated records and contact your administrator for an archive export.",
  evidence_bundle_requires_archive_export:
    "This journey needs an archive export because its evidence history exceeds the standard export limit.",
  ledger_integrity_verification_failed:
    "The journey’s integrity could not be confirmed. Export and attestation were not completed. Contact your administrator with the support reference.",
  output_integrity_verification_failed:
    "This document’s integrity could not be confirmed. Contact your administrator before using the export.",
  message_integrity_verification_failed:
    "This message could not be verified. Contact your administrator before relying on its contents.",
});
for (const code of [
  "authentication_required",
  "invalid_access_token",
  "invalid_enrollment_token",
  "invalid_refresh_token",
  "session_expired_or_revoked",
  "refresh_token_reuse_detected",
])
  descriptions[code] =
    "Your session has expired or changed. Sign in again to continue.";
for (const code of [
  "record_not_found",
  "entry_not_found",
  "section_not_found",
  "task_not_found",
  "output_not_found",
  "membership_not_found",
  "provider_not_found",
  "session_not_found",
  "record_collection_not_found",
  "trusted_network_not_found",
  "worksite_site_not_found",
])
  descriptions[code] =
    "This record is no longer available in your current workspace. Refresh the list or contact your facility administrator.";
for (const code of [
  "database_unavailable_retry_request",
  "schema_migration_required",
  "restricted_runtime_database_role_required",
  "rate_limit_service_unavailable",
  "configuration_lifecycle_missing",
  "verified_provider_authority_scope_required",
  "internal_error",
  "invalid_response",
])
  descriptions[code] =
    "The service could not complete this request. Please try loading the record again or contact support if the problem continues.";

descriptions.valid_png_jpeg_or_webp_logo_required =
  "Choose a valid PNG, JPEG or WebP image with no more than four million pixels.";
descriptions.upstream_timeout =
  "The service took too long to respond. Try loading the record again.";
