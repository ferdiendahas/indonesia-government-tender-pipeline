-- Ringkasan per bulan, tingkat instansi, dan jenis tender. Dashboard tinggal ngejumlahin sesuai filternya.
-- Semua kolomnya jumlah, bukan persen atau rata-rata, karena persen nggak bisa dijumlahin.
select
    f.tahun,
    extract(month from f.tanggal_menang) as bulan,
    i.tingkat,
    j.kelompok as jenis,
    count(*) as tender,
    sum(f.nilai_kontrak) as nilai,
    -- Di bawah ini cuma tender yang HPS-nya wajar.
    sum(case when f.hps_wajar then f.hps else 0 end) as hps_dihitung,
    sum(case when f.hps_wajar then f.nilai_kontrak else 0 end) as nilai_dihitung,
    -- "Nyaris mentok" = nilai kontraknya kurang dari 1% di bawah HPS.
    sum(case when f.persen_di_bawah_hps < 1 then 1 else 0 end) as nyaris_mentok,
    sum(case when f.persen_di_bawah_hps >= 1 and f.persen_di_bawah_hps < 5 then 1 else 0 end) as jarak_1_5,
    sum(case when f.persen_di_bawah_hps >= 5 and f.persen_di_bawah_hps < 10 then 1 else 0 end) as jarak_5_10,
    sum(case when f.persen_di_bawah_hps >= 10 and f.persen_di_bawah_hps < 20 then 1 else 0 end) as jarak_10_20,
    sum(case when f.persen_di_bawah_hps >= 20 then 1 else 0 end) as jarak_20_lebih
from {{ ref('fakta_tender') }} as f
join {{ ref('dim_instansi') }} as i on i.instansi_id = f.instansi_id
join {{ ref('dim_jenis') }} as j on j.jenis_id = f.jenis_id
where f.tahun between {{ var('tahun_awal') }} and {{ var('tahun_akhir') }}
group by 1, 2, 3, 4
