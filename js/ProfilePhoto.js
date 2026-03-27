//mudar foto de perfil

class ProfilePhoto extends CoverManager {
    constructor() {
        super('profilePhotoInput', 'profilePhotoUrl', 'profilePhotoPreview');
    }
    
    /** Override para atualizar foto de perfil */
    _setPreview(value) {
        super._setPreview(value);
        const profileImg = document.getElementById('profilePhotoPreview');
        if (profileImg) {
        profileImg.src = value || 'default-profile.png'; // fallback para imagem padrão
        }
    }
    }

// Inicialização

document.addEventListener('DOMContentLoaded', () => {
    const profilePhoto = new ProfilePhoto();
}
);

// entrar no  perfil do usuário e clicar na foto para abrir o modal de edição, onde ele pode escolher uma nova foto de perfil. O código acima gerencia a seleção e visualização da nova foto, garantindo que a interface seja atualizada corretamente.









    