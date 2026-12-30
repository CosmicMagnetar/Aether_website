"""Build AETHER models.  blender -b -P blender/build.py -- [names... | all]
GLBs go to blender/out (then `npm run models` shrinks them into src/models/standins),
editable .blend files to blender/models."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import kit
mods = []
for name in ('nature', 'props', 'buildings', 'characters'):
    if os.path.exists(os.path.join(kit.HERE, name + '.py')):
        mods.append(__import__(name))
table = {f.__name__.replace('_', '-'): f for mod in mods for f in mod.ALL}
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['all']
if args == ['list']:
    print('NAMES', ' '.join(table)); sys.exit()
names = list(table) if args == ['all'] else args
for n in names:
    kit.reset()
    table[n]().finish(os.path.join(kit.HERE, 'out'), os.path.join(kit.HERE, 'models'))
