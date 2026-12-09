<?php
namespace App\Core;
/** Error yang aman ditampilkan ke pengguna; code = HTTP status. */
class ApiException extends \RuntimeException {}
