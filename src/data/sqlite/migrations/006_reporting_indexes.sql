CREATE INDEX staff_reporting_status_idx ON staff_members(status, archived_at);
CREATE INDEX identities_reporting_status_idx ON local_identities(status, staff_id);
CREATE INDEX memberships_reporting_branch_idx ON branch_memberships(branch_id, revoked_at, staff_id);
CREATE INDEX compliance_reporting_review_date_idx ON compliance_records(review_date, state, branch_id);
CREATE INDEX compliance_reporting_expiry_date_idx ON compliance_records(expiry_date, state, branch_id);
CREATE INDEX content_reporting_updated_idx ON internal_content_records(updated_at DESC, scope, branch_id, status);
CREATE INDEX media_reporting_updated_idx ON media_assets(updated_at DESC, scope, branch_id, review_status);
