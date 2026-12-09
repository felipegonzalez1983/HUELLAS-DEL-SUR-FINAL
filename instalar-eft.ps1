param([string]$Proyecto = "$env:USERPROFILE\Desktop\huellas-web")
$ErrorActionPreference = 'Stop'
$public = Join-Path $Proyecto 'public'
$index = Join-Path $public 'index.html'
$source = Join-Path $PSScriptRoot 'exposicion-eft.html'
if (!(Test-Path $index) -or !(Test-Path $source)) { throw 'No se encontro index.html o exposicion-eft.html. Revisa las carpetas.' }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$html = [IO.File]::ReadAllText($index,$utf8)
if ($html.Contains('id="eft-presentation"')) { Copy-Item $source (Join-Path $public 'exposicion-eft.html') -Force; $html=$html.Replace('height:85vh;min-height:650px','height:calc(100vh - 135px);min-height:480px'); [IO.File]::WriteAllText($index,$html,$utf8); Write-Host 'Presentacion actualizada; menu ya instalado.'; exit }
foreach ($token in @('</aside>','</main>','</body>','id="dashboard"','id="laboratorio"','id="academy"','function inicio(','function abrir(','function abrirAcademy(')) { if (!$html.Contains($token)) { throw "Estructura no reconocida: $token. No se modifico index.html." } }
$menu = @'
<div class="section-mini">Examen final</div>
<button class="menu" onclick="abrirEFT(this)">&#9654; Presentaci&oacute;n Examen Final</button>
'@
$section = @'
<section id="eft-presentation" hidden>
  <iframe id="eft-frame" title="Presentaci&oacute;n Examen Final" allowfullscreen style="width:100%;height:calc(100vh - 135px);min-height:480px;border:1px solid #334155;border-radius:14px;background:#0b1423"></iframe>
</section>
'@
$script = @'
<script>
function abrirEFT(boton){
  solicitudActual++; pruebaActual=null; marcarMenu(boton);
  for(const id of ['dashboard','laboratorio','academy']) document.getElementById(id).hidden=true;
  document.getElementById('eft-presentation').hidden=false;
  document.getElementById('titulo').textContent='Presentaci\u00f3n Examen Final';
  const f=document.getElementById('eft-frame'); if(!f.getAttribute('src')) f.src='/exposicion-eft.html';
  window.scrollTo(0,0);
}
const eftInicio=inicio, eftAbrir=abrir, eftAcademy=abrirAcademy;
inicio=function(...args){document.getElementById('eft-presentation').hidden=true;return eftInicio(...args)};
abrir=function(...args){document.getElementById('eft-presentation').hidden=true;return eftAbrir(...args)};
abrirAcademy=function(...args){document.getElementById('eft-presentation').hidden=true;return eftAcademy(...args)};
</script>
'@
$backup = Join-Path $Proyecto ('index-antes-eft-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.html')
Copy-Item $index $backup
Copy-Item $source (Join-Path $public 'exposicion-eft.html') -Force
$html=$html.Replace('</aside>',$menu+"`n</aside>").Replace('</main>',$section+"`n</main>").Replace('</body>',$script+"`n</body>")
[IO.File]::WriteAllText($index,$html,$utf8)
Write-Host 'PRESENTACION EFT INTEGRADA' -ForegroundColor Green
Write-Host "Respaldo: $backup"
Write-Host 'Abre http://localhost:3000 y presiona Ctrl+F5.'
