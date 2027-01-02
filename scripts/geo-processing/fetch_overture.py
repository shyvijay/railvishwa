"""Downloads one Overture theme for Maharashtra, or another box: python fetch_overture.py THEME TYPE OUT.parquet [WEST,SOUTH,EAST,NORTH]"""
import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, pyarrow as pa, sys, time
from concurrent.futures import ThreadPoolExecutor
theme,ty,out=sys.argv[1:4]
B=tuple(map(float,sys.argv[4].split(','))) if len(sys.argv)>4 else (72.7,15.1,79.4,21.4)
s3=fs.S3FileSystem(anonymous=True,region='us-west-2')
base=f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={ty}'
files=[f.path for f in s3.get_file_info(fs.FileSelector(base)) if f.size]
cols={'segment':['id','names','subtype','class','connectors','rail_flags','geometry','bbox'],'water':['id','names','subtype','class','geometry','bbox'],'land':['id','names','subtype','class','elevation','geometry','bbox'],'infrastructure':['id','names','subtype','class','geometry','bbox']}[ty]
def job(p):
  f=pq.ParquetFile(p,filesystem=s3);m=f.metadata;ix={m.schema.column(i).path:i for i in range(m.num_columns)};keep=[]
  for g in range(m.num_row_groups):
    r=m.row_group(g);s={k:r.column(ix['bbox.'+k]).statistics for k in('xmin','xmax','ymin','ymax')}
    if s['xmin'].min<=B[2] and s['xmax'].max>=B[0] and s['ymin'].min<=B[3] and s['ymax'].max>=B[1]:keep.append(g)
  res=[]
  for g in keep:
    t=f.read_row_group(g,columns=cols);b=t['bbox'].combine_chunks()
    k=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),B[2]),pc.greater_equal(b.field('xmax'),B[0])),pc.and_(pc.less_equal(b.field('ymin'),B[3]),pc.greater_equal(b.field('ymax'),B[1])))
    k=pc.and_(k,pc.equal(t['subtype'],'rail') if ty=='segment' else (pc.is_in(t['subtype'],value_set=pa.array(['river','canal','lake','reservoir','ocean','physical'])) if ty=='water' else pc.and_(pc.equal(t['subtype'],'physical'),pc.is_valid(t['names'])) if ty=='land' else pc.equal(t['subtype'],'transit')))
    res.append(t.filter(k))
  return len(keep),res
t0=time.time()
with ThreadPoolExecutor(6) as ex:rs=list(ex.map(job,files))
t=pa.concat_tables([x for _,r in rs for x in r]);pq.write_table(t,out);print(ty,sum(n for n,_ in rs),'groups',t.num_rows,'rows',round(time.time()-t0),'s')
