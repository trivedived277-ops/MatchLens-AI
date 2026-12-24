import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from train_xg import load_licensed_shots

class ImportTests(unittest.TestCase):
    def test_normalized_row_keeps_goal_and_excludes_penalty_and_shootout(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"shots.csv"
            p.write_text("match_id,x,y,body_part,shot_type,outcome,is_shootout\n"
                         "m1,108,40,Head,Open Play,Goal,false\n"
                         "m1,108,40,Right Foot,Penalty,Goal,false\n"
                         "m1,108,40,Right Foot,Open Play,Goal,true\n",encoding="utf8")
            rows=load_licensed_shots(p,"Synthetic import test","Local test only")
            self.assertEqual(len(rows),1)
            self.assertEqual(rows[0][1],1)
            self.assertEqual(rows[0][2],"Synthetic import test:m1")

    def test_invalid_coordinate_is_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"shots.csv"
            p.write_text("match_id,x,y,body_part,shot_type,outcome,is_shootout\n"
                         "m1,125,40,Head,Open Play,Goal,false\n",encoding="utf8")
            with self.assertRaises(ValueError):
                load_licensed_shots(p,"Synthetic import test","Local test only")

if __name__ == "__main__": unittest.main()
