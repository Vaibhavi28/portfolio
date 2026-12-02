# Builds an ONNX copy of Real-ESRGAN animevideov3 (SRVGGNetCompact) from its .pth without torch.
# Load the Real-ESRGAN animevideov3 checkpoint WITHOUT torch (restricted unpickler: only
# tensor-rebuild helpers are allowed, nothing else can execute) and emit an equivalent ONNX graph.
import pickle, zipfile, sys, collections
import numpy as np, onnx
from onnx import helper, TensorProto, numpy_helper

path, out = sys.argv[1], sys.argv[2]
zf = zipfile.ZipFile(path)
prefix = zf.namelist()[0].split('/')[0]

class FloatStorage: pass
def rebuild_tensor_v2(storage, offset, size, stride, *args):
    key, = storage
    raw = np.frombuffer(zf.read(f'{prefix}/data/{key}'), dtype=np.float32)
    n = int(np.prod(size)) if size else 1
    arr = raw[offset:offset + n]
    return arr.reshape(size) if size else arr.reshape(())

class Restricted(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) == ('torch._utils', '_rebuild_tensor_v2'): return rebuild_tensor_v2
        if (module, name) == ('torch', 'FloatStorage'): return FloatStorage
        if (module, name) == ('collections', 'OrderedDict'): return collections.OrderedDict
        raise pickle.UnpicklingError(f'blocked {module}.{name}')
    def persistent_load(self, pid):
        # ('storage', FloatStorage, key, location, numel)
        return (pid[2],)

sd = Restricted(zf.open(f'{prefix}/data.pkl')).load()
if 'params' in sd: sd = sd['params']
keys = sorted({int(k.split('.')[1]) for k in sd}, key=int)
print('layers:', len(keys), 'last:', keys[-1])

inits, nodes = [], []
x = 'input'
i = 0
for idx in keys:
    w = sd[f'body.{idx}.weight']
    if w.ndim == 4:
        wn, bn = f'w{idx}', f'b{idx}'
        inits += [numpy_helper.from_array(w.copy(), wn), numpy_helper.from_array(sd[f'body.{idx}.bias'].copy(), bn)]
        y = f'c{idx}'
        nodes.append(helper.make_node('Conv', [x, wn, bn], [y], pads=[1, 1, 1, 1], kernel_shape=[3, 3]))
        x = y
    else:  # PReLU, per-channel slope -> shape (C,1,1)
        sn = f's{idx}'
        inits.append(numpy_helper.from_array(w.reshape(-1, 1, 1).copy(), sn))
        y = f'p{idx}'
        nodes.append(helper.make_node('PRelu', [x, sn], [y]))
        x = y
nodes.append(helper.make_node('DepthToSpace', [x], ['ps'], blocksize=4, mode='CRD'))
inits.append(numpy_helper.from_array(np.array([1, 1, 4, 4], np.float32), 'scales'))
nodes.append(helper.make_node('Resize', ['input', '', 'scales'], ['base'], mode='nearest'))
nodes.append(helper.make_node('Add', ['ps', 'base'], ['output']))
g = helper.make_graph(nodes, 'srvgg', [helper.make_tensor_value_info('input', TensorProto.FLOAT, [1, 3, None, None])],
                      [helper.make_tensor_value_info('output', TensorProto.FLOAT, [1, 3, None, None])], inits)
m = helper.make_model(g, opset_imports=[helper.make_opsetid('', 17)], ir_version=8)
onnx.checker.check_model(m)
onnx.save(m, out)
print('saved', out)
