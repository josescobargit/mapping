"""Pruebas sin Docker/red del contrato de preparación; no crean datos de APP MAPEO."""
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec=importlib.util.spec_from_file_location('mobile',Path(__file__).resolve().parents[1]/'tools/mobile-trial.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class TrialConfiguration(unittest.TestCase):
    def test_origin(self):
        self.assertEqual(m.validate_origin('https://trial.example.invalid'),'https://trial.example.invalid')
        for value in ['http://trial.example.invalid','https://trial.example.invalid/path','https://trial.example.invalid?x=1','https://user:password@trial.example.invalid','https://127.0.0.1','https://trial.example.invalid:8443']:
            with self.assertRaises(AssertionError):m.validate_origin(value)
    def test_project_guard(self):
        for value in ['app-mapeo-compose','mapeo-trial-../../other','mapeo-recovery-1234567890','mapeo-trial-arbitrary']:
            with self.assertRaises(AssertionError):m.folder(value)
    def test_closed_routes(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder);(path/'index.html').write_text('app');(path/'.env').write_text('NOT_SERVED');(path/'secret.json').write_text('NOT_SERVED')
            c=m.edge_config(m.ORIGIN,path);manager=c['static_resources']['listeners'][0]['filter_chains'][0]['filters'][0]['typed_config'];v=manager['route_config']['virtual_hosts'][0];routes=v['routes']
            paths={r['match'].get('path') for r in routes}
            self.assertIn('/rest/v1/rpc/my_access',paths);self.assertIn('/rest/v1/rpc/m07_apply',paths)
            for p in ['/auth/v1/admin/users','/rest/v1/rpc/admin_set_user_access','/storage/v1/bucket','/.env','/secret.json','/api/platform/profile']:self.assertNotIn(p,paths)
            self.assertEqual(routes[-1]['direct_response']['status'],404);self.assertEqual(routes[0]['direct_response']['status'],403)
            self.assertNotIn('admin',c);self.assertNotIn('access_log',manager)
            self.assertEqual(v['domains'],['mapeo-trial.example.invalid','127.0.0.1:5180','edge:8080'])
    def test_no_automatic_publication(self):
        text=(m.ROOT/'tools/mobile-trial.py').read_text()
        self.assertNotIn('cloudflared tunnel',text);self.assertNotIn('docker volume rm',text);self.assertNotIn('down -v',text)

if __name__=='__main__':unittest.main()
