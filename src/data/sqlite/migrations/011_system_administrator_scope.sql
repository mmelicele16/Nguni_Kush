-- The one-time local system administrator can manage local identities and
-- role definitions, but does not automatically receive business permissions.
DELETE FROM role_permissions WHERE role_id='system-administrator';
INSERT INTO role_permissions(role_id,permission_id) VALUES
  ('system-administrator','staff.read'),
  ('system-administrator','staff.manage'),
  ('system-administrator','roles.read'),
  ('system-administrator','roles.manage');
