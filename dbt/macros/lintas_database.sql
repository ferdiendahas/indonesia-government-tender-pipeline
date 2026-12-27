{# Fungsi yang cara nulisnya beda antara PostgreSQL dan BigQuery. #}

{# Semua selain huruf dan angka jadi satu spasi: "pt.  Maju-Jaya" -> "PT MAJU JAYA" #}
{% macro rapihin_nama(kolom) %}
  {%- if target.type == 'bigquery' -%} trim(regexp_replace(upper({{ kolom }}), r'[^A-Z0-9]+', ' '))
  {%- else -%} trim(regexp_replace(upper({{ kolom }}), '[^A-Z0-9]+', ' ', 'g'))
  {%- endif -%}
{% endmacro %}

{% macro cocok(kolom, pola) %}
  {%- if target.type == 'bigquery' -%} regexp_contains({{ kolom }}, r'{{ pola }}')
  {%- else -%} {{ kolom }} ~ '{{ pola }}'
  {%- endif -%}
{% endmacro %}

{# "2023-07-20T00:00:00.000000Z" -> tanggal. Tahun yang nggak masuk akal (0001, 2120) jadi kosong. #}
{% macro tanggal_wajar(kolom) %}
  case when {{ cocok(kolom, '^20[0-2][0-9]-') }} then cast(substr({{ kolom }}, 1, 10) as date) end
{% endmacro %}
