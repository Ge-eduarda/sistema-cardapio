<?php
require_once dirname(__DIR__, 2) . '/configuracao/verificar_sessao.php';
require_once dirname(__DIR__, 2) . '/configuracao/caminhos_da_aplicacao.php';

$nome_usuario = $_SESSION['nome_usuario_logado'] ?? 'Usuário';
$email_usuario = $_SESSION['login_usuario_logado'] ?? '';
$nivel_usuario = $_SESSION['nivel_usuario_logado'] ?? 'atendente';
$imagem_sessao = $_SESSION['url_imagem_usuario_logado'] ?? '';

$url_avatar = $imagem_sessao !== '' ? url_publica_imagem($imagem_sessao) : url_da_aplicacao('recursos/uploads/sem_foto.svg');
?>
<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <?php include dirname(__DIR__, 2) . '/componentes/pwa_head.php'; ?>
    <link rel="stylesheet" href="<?php echo htmlspecialchars(url_da_aplicacao('recursos/css/estilos.css')); ?>">
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600&display=swap" rel="stylesheet">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/js/all.min.js" crossorigin="anonymous"></script>
    <title>Meu Perfil | Sistema</title>
</head>

<body class="perfil-page">
    <?php include dirname(__DIR__, 2) . '/componentes/nav.php'; ?>

    <main id="main_perfil_new">
        <header id="header_perfil" class="page-header">
            <h2>Meu Perfil</h2>
        </header>

        <!-- Card do cabeçalho: avatar + nome + nível -->
        <div class="perfil-card perfil-header-card">
            <div class="perfil-avatar-upload" id="avatar-upload-area">
                <img
                    src="<?php echo htmlspecialchars($url_avatar); ?>"
                    alt="Foto de perfil"
                    class="perfil-avatar-img"
                    id="avatar-preview"
                >
                <label for="input-foto" class="perfil-avatar-overlay">
                    <i class="fas fa-camera"></i>
                </label>
                <input
                    type="file"
                    id="input-foto"
                    name="foto"
                    accept="image/*"
                    hidden
                >
            </div>
            <h2 id="perfil-nome-display"><?php echo htmlspecialchars($nome_usuario); ?></h2>
            <span class="badge-nivel <?php echo htmlspecialchars($nivel_usuario); ?>">
                <?php echo htmlspecialchars($nivel_usuario); ?>
            </span>
        </div>

        <!-- Form + Senha lado a lado no desktop -->
        <div class="perfil-row">
            <!-- Informações pessoais -->
            <div class="perfil-card perfil-form-section">
                <h3 class="perfil-section-title">Informações Pessoais</h3>
                <form id="form_perfil" enctype="multipart/form-data">
                    <div class="form-group">
                        <label for="input-nome">Nome</label>
                        <input
                            type="text"
                            id="input-nome"
                            name="nome"
                            value="<?php echo htmlspecialchars($nome_usuario); ?>"
                            required
                        >
                    </div>
                    <div class="form-group">
                        <label for="input-email">E-mail</label>
                        <input
                            type="email"
                            id="input-email"
                            name="login"
                            value="<?php echo htmlspecialchars($email_usuario); ?>"
                            readonly
                        >
                    </div>
                    <button type="submit" class="btn_salvar">
                        <i class="fas fa-check"></i>
                        Salvar Alterações
                    </button>
                </form>
            </div>

            <!-- Alterar senha -->
            <div class="perfil-card perfil-secao-senha">
                <h3 class="perfil-section-title">Alterar Senha</h3>
                <div id="senha-feedback"></div>
                <form id="form_alterar_senha">
                    <div class="form-group input-senha-wrap">
                        <label for="senha-atual">Senha Atual</label>
                        <input
                            type="password"
                            id="senha-atual"
                            name="senha_atual"
                            placeholder="Digite sua senha atual"
                            required
                        >
                    </div>
                    <div class="form-group input-senha-wrap">
                        <label for="nova-senha">Nova Senha</label>
                        <input
                            type="password"
                            id="nova-senha"
                            name="nova_senha"
                            placeholder="Mínimo 4 caracteres"
                            required
                        >
                    </div>
                    <div class="form-group input-senha-wrap">
                        <label for="confirmar-senha">Confirmar Nova Senha</label>
                        <input
                            type="password"
                            id="confirmar-senha"
                            name="confirmar_senha"
                            placeholder="Repita a nova senha"
                            required
                        >
                    </div>
                    <button type="submit" class="btn-alterar-senha">
                        <i class="fas fa-key"></i>
                        Alterar Senha
                    </button>
                </form>
            </div>
        </div>
    </main>

    <?php include dirname(__DIR__, 2) . '/componentes/app_boot.php'; ?>
    <script src="<?php echo htmlspecialchars(url_da_aplicacao('recursos/js/scripts_painel.js')); ?>"></script>
    <script src="<?php echo htmlspecialchars(url_da_aplicacao('recursos/js/cliente_http.js')); ?>"></script>
    <script>
    (function () {
        'use strict';

        var URL_API = '<?php echo htmlspecialchars(url_da_aplicacao('apis/perfil.php')); ?>';
        var avatarPreview = document.getElementById('avatar-preview');
        var nomeDisplay = document.getElementById('perfil-nome-display');
        var inputFoto = document.getElementById('input-foto');
        var formPerfil = document.getElementById('form_perfil');
        var formSenha = document.getElementById('form_alterar_senha');
        var senhaFeedback = document.getElementById('senha-feedback');

        // Preview da foto ao selecionar
        inputFoto.addEventListener('change', function () {
            var file = this.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function (e) {
                avatarPreview.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });

        // Submissão: salvar perfil (nome + foto)
        formPerfil.addEventListener('submit', function (e) {
            e.preventDefault();
            var btn = formPerfil.querySelector('.btn_salvar');
            var textoOriginal = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

            // Validação do tamanho do arquivo (máx 2MB)
            if (inputFoto.files[0] && inputFoto.files[0].size > 2 * 1024 * 1024) {
                alert('A foto é muito grande (máximo 2MB). Escolha uma imagem menor.');
                btn.innerHTML = textoOriginal;
                btn.disabled = false;
                return;
            }

            var fd = new FormData();
            fd.append('nome', document.getElementById('input-nome').value);

            if (inputFoto.files[0]) {
                fd.append('foto', inputFoto.files[0]);
            }

            apiFetch(URL_API + '?acao=salvar_perfil', {
                method: 'POST',
                body: fd
            }).then(function (res) {
                if (res.success) {
                    nomeDisplay.textContent = res.dados.nome || document.getElementById('input-nome').value;
                    if (res.dados.url_imagem) {
                        avatarPreview.src = res.dados.url_imagem;
                    }
                    // Limpa o input de foto para não reenviar
                    inputFoto.value = '';
                    btn.innerHTML = '<i class="fas fa-check"></i> Salvo!';
                    setTimeout(function () {
                        btn.innerHTML = textoOriginal;
                        btn.disabled = false;
                    }, 2000);
                } else {
                    alert(res.message || 'Erro ao salvar perfil.');
                    btn.innerHTML = textoOriginal;
                    btn.disabled = false;
                }
            }).catch(function () {
                alert('Erro de conexão. Tente novamente.');
                btn.innerHTML = textoOriginal;
                btn.disabled = false;
            });
        });

        // Submissão: alterar senha
        formSenha.addEventListener('submit', function (e) {
            e.preventDefault();
            var btn = formSenha.querySelector('.btn-alterar-senha');
            var textoOriginal = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Alterando...';

            var payload = {
                senha_atual: document.getElementById('senha-atual').value,
                nova_senha: document.getElementById('nova-senha').value,
                confirmar_senha: document.getElementById('confirmar-senha').value
            };

            apiFetch(URL_API + '?acao=alterar_senha', {
                method: 'POST',
                body: JSON.stringify(payload)
            }).then(function (res) {
                if (res.success) {
                    senhaFeedback.className = 'perfil-senha-feedback sucesso';
                    senhaFeedback.textContent = res.message;
                    formSenha.reset();
                } else {
                    senhaFeedback.className = 'perfil-senha-feedback erro';
                    senhaFeedback.textContent = res.message;
                }
                senhaFeedback.style.display = 'block';
                btn.innerHTML = textoOriginal;
                btn.disabled = false;
            }).catch(function () {
                senhaFeedback.className = 'perfil-senha-feedback erro';
                senhaFeedback.textContent = 'Erro de conexão. Tente novamente.';
                senhaFeedback.style.display = 'block';
                btn.innerHTML = textoOriginal;
                btn.disabled = false;
            });
        });
    })();
    </script>
</body>
</html>
