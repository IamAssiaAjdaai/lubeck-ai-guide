"""Archive-validator regression tests: synthetic malicious inputs, never actual credentials."""
import unittest
import sys
sys.dont_write_bytecode = True
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import handoff


class HandoffAuditTests(unittest.TestCase):
    def setUp(self):
        self.valid = {'START.md': b'[Probe](samples/P-ONE.md)', 'samples/P-ONE.md': b'Fiktiver Betrieb. https://s01.example/leistungen'}

    def test_valid_packet(self):
        handoff.audit_blind(self.valid, ['P-ONE'])

    def test_key_inside_archive(self):
        packet = deepcopy(self.valid)
        packet['KEY.json'] = b'{}'
        with self.assertRaisesRegex(ValueError, 'KEY_IN_REVIEWER'):
            handoff.audit_blind(packet, ['P-ONE'])

    def test_provider_or_source_identity(self):
        for leak in ['OpenAI', 'schemaVersion', 'offline-mock', 'https://github.com/example/source', 'sourceSha256', 'v2']:
            with self.subTest(leak=leak):
                packet = deepcopy(self.valid)
                packet['START.md'] += ('\n'+leak).encode()
                with self.assertRaisesRegex(ValueError, 'BLINDING_IDENTITY'):
                    handoff.audit_blind(packet, ['P-ONE'])

    def test_synthetic_credential_and_contact_sentinels(self):
        for value in ['sk-proj-synthetic-test-only-123456', 'person@example.test', 'postgresql://synthetic:fake@localhost/test']:
            with self.subTest(value_type=value.split(':')[0][:3]):
                packet = deepcopy(self.valid)
                packet['START.md'] += ('\n'+value).encode()
                with self.assertRaisesRegex(ValueError, 'POSSIBLE_SECRET'):
                    handoff.audit_blind(packet, ['P-ONE'])

    def test_missing_output(self):
        with self.assertRaisesRegex(ValueError, 'MISSING_REVIEWED_OUTPUT'):
            handoff.audit_blind(self.valid, ['P-ONE', 'P-TWO'])

    def test_broken_relative_reference(self):
        packet = deepcopy(self.valid)
        packet['START.md'] = b'[Missing](samples/P-MISSING.md)'
        with self.assertRaisesRegex(ValueError, 'BROKEN_REVIEWER_REFERENCE'):
            handoff.audit_blind(packet, ['P-ONE'])

    def test_unexpected_external_reference(self):
        packet = deepcopy(self.valid)
        packet['START.md'] += b' https://external.example/real'
        with self.assertRaisesRegex(ValueError, 'UNEXPECTED_EXTERNAL_SOURCE'):
            handoff.audit_blind(packet, ['P-ONE'])

    def test_parent_path_in_zip(self):
        with TemporaryDirectory() as folder:
            path = Path(folder)/'unsafe.zip'
            with ZipFile(path, 'w') as archive:
                archive.writestr('../escape.md', 'synthetic')
            with self.assertRaisesRegex(ValueError, 'UNSAFE_ARCHIVE_PATH'):
                handoff.archive_bytes(path)

    def test_exact_mapping_and_original_preservation(self):
        rows = handoff.mapping_audit()
        self.assertEqual(sum(r['findings'] for r in rows), 248)
        self.assertEqual(sum(r['groupedDecisions'] for r in rows), 35)
        inventory = handoff.OUT/'preserved-inputs.json'
        if inventory.exists():  # Local preservation check; omitted from the future public checkout.
            for name, digest in handoff.load(inventory).items():
                self.assertEqual(handoff.digest((handoff.ROOT/name).read_bytes()), digest, name)


if __name__ == '__main__':
    unittest.main()
