param([string]$RepositoryName = 'fitprogress')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'Установите GitHub CLI и выполните gh auth login, затем повторите запуск.' }
& gh auth status
if ($LASTEXITCODE -ne 0) { throw 'Выполните gh auth login.' }
$accountName = & gh api user --jq .login
if ($LASTEXITCODE -ne 0) { throw 'Не удалось определить аккаунт GitHub.' }
if (-not (Test-Path -LiteralPath '.git')) {
  & git init -b main
  if ($LASTEXITCODE -ne 0) { throw 'Не удалось инициализировать git.' }
}
& git add .
& git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  & git commit -m 'Build FitProgress fitness tracker'
  if ($LASTEXITCODE -ne 0) { throw 'Не удалось создать коммит. Настройте git user.name и user.email.' }
}
$remoteNames = & git remote
$existingRemote = if ($remoteNames -contains 'origin') { & git remote get-url origin } else { '' }
if (-not $existingRemote) {
  & gh repo create "$accountName/$RepositoryName" --public --source . --remote origin
  if ($LASTEXITCODE -ne 0) { throw 'Не удалось создать репозиторий. Возможно, такое имя занято.' }
} elseif ($existingRemote -notmatch ('[:/]' + [regex]::Escape("$accountName/$RepositoryName") + '(\.git)?$')) {
  throw "origin уже указывает на $existingRemote. Проверьте репозиторий перед публикацией."
}
& gh api --method POST "repos/$accountName/$RepositoryName/pages" -f build_type=workflow
if ($LASTEXITCODE -ne 0) {
  & gh api "repos/$accountName/$RepositoryName/pages" --jq .build_type
  if ($LASTEXITCODE -ne 0) { throw 'Не удалось включить Pages. Выберите GitHub Actions в Settings / Pages.' }
}
& git push -u origin main
if ($LASTEXITCODE -ne 0) { throw 'Не удалось отправить исходники.' }
Write-Host "Откройте https://github.com/$accountName/$RepositoryName/actions и дождитесь успешного деплоя."
Write-Host 'Подтверждённый адрес публикации появится в Settings / Pages.'
& gh repo view "$accountName/$RepositoryName" --web
